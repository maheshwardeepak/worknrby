import { Injectable, NotFoundException, ForbiddenException, ConflictException, HttpException, HttpStatus } from '@nestjs/common'
import { PrismaService } from '../../database/prisma.service'
import { ApplicationStatus, ContactMethod, SalaryMatch } from '@prisma/client'
import { NotificationsService } from '../notifications/notifications.service'
import { maskCandidateName, sortCandidateCards } from '@worknrby/shared/job-candidates'

@Injectable()
export class ApplicationsService {
  constructor(
    private prisma: PrismaService,
    private notificationsService: NotificationsService,
  ) {}

  async create(userId: string, dto: { jobId: string }) {
    return this.apply(userId, dto.jobId)
  }

  async apply(userId: string, jobId: string) {
    const seeker = await this.prisma.seekerProfile.findUnique({ where: { userId } })
    if (!seeker) throw new ForbiddenException('Only job seekers can apply')

    const job = await this.prisma.job.findUnique({ where: { id: jobId }, include: { employer: true, category: true } })
    if (!job) throw new NotFoundException('Job not found')
    if (job.status !== 'active') throw new ForbiddenException('This job is no longer accepting applications')

    const existing = await this.prisma.application.findUnique({
      where: { jobId_seekerId: { jobId, seekerId: seeker.id } },
    })
    if (existing) throw new ConflictException('You have already applied to this job')

    // Check application cooling - max 8 applications per hour
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000)
    const recentApplications = await this.prisma.application.findMany({
      where: {
        seekerId: seeker.id,
        appliedAt: { gte: oneHourAgo },
      },
      select: { jobId: true, job: { select: { categoryId: true } } },
    })

    if (recentApplications.length >= 8) {
      // Find the oldest application in the window to calculate cooldown
      const oldestInWindow = recentApplications.sort((a, b) => 
        new Date(a.jobId).getTime() - new Date(b.jobId).getTime()
      )[0]
      
      // Get the actual appliedAt of the 8th application
      const eighthApplication = await this.prisma.application.findFirst({
        where: { seekerId: seeker.id },
        orderBy: { appliedAt: 'desc' },
        skip: 7,
        take: 1,
      })
      
      if (eighthApplication) {
        const cooldownEnds = new Date(eighthApplication.appliedAt.getTime() + 60 * 60 * 1000)
        throw new HttpException(
          {
            message: 'Application limit reached. Please wait before applying to more jobs.',
            code: 'COOLDOWN_ACTIVE',
            cooldownEndsAt: cooldownEnds.toISOString(),
            remainingSeconds: Math.ceil((cooldownEnds.getTime() - Date.now()) / 1000),
          },
          HttpStatus.TOO_MANY_REQUESTS,
        )
      }
    }

    // Check for category nudge - 5+ applications in same category within 1 hour
    const sameCategoryCount = recentApplications.filter(
      (app) => app.job.categoryId === job.categoryId,
    ).length

    let categoryNudge: string | null = null
    if (sameCategoryCount >= 5) {
      categoryNudge = `You've applied to ${sameCategoryCount + 1} jobs in this category recently. Consider exploring other categories to diversify your applications.`
    }

    const seekerSkills = await this.prisma.seekerSkill.findMany({ where: { seekerId: seeker.id }, select: { skillId: true } })
    const jobSkills = await this.prisma.jobSkill.findMany({ where: { jobId }, select: { skillId: true } })

    const seekerSkillIds = new Set(seekerSkills.map((s) => s.skillId))
    const jobSkillIds = new Set(jobSkills.map((s) => s.skillId))
    const matchingSkills = [...jobSkillIds].filter((id) => seekerSkillIds.has(id))
    const matchScore = jobSkillIds.size > 0 ? matchingSkills.length / jobSkillIds.size : 0

    const distanceMeters = this.calculateDistance(seeker.latitude, seeker.longitude, job.latitude, job.longitude)

    let salaryMatch: SalaryMatch = SalaryMatch.match
    if (seeker.expectedSalaryMin && seeker.expectedSalaryMin > job.salaryMax) salaryMatch = SalaryMatch.seeker_high
    else if (seeker.expectedSalaryMax && seeker.expectedSalaryMax < job.salaryMin) salaryMatch = SalaryMatch.seeker_low

    const application = await this.prisma.application.create({
      data: { jobId, seekerId: seeker.id, matchScore, distanceMeters, status: ApplicationStatus.applied, salaryMatch },
      include: { job: { include: { category: true, employer: { include: { user: { select: { phone: true } } } }, location: true } } },
    })

    return { ...application, categoryNudge }
  }

  async findBySeeker(userId: string) {
    return this.getMyApplications(userId)
  }

  async getMyApplications(userId: string) {
    const seeker = await this.prisma.seekerProfile.findUnique({ where: { userId } })
    if (!seeker) throw new ForbiddenException('Only job seekers can view applications')

    return this.prisma.application.findMany({
      where: { seekerId: seeker.id },
      orderBy: { appliedAt: 'desc' },
      include: { job: { include: { category: true, employer: { include: { user: { select: { phone: true } } } }, location: true } } },
    })
  }

  async getJobApplicationStatus(userId: string, jobId: string) {
    const seeker = await this.prisma.seekerProfile.findUnique({ where: { userId } })
    if (!seeker) throw new ForbiddenException('Only job seekers can view application status')

    const application = await this.prisma.application.findUnique({
      where: { jobId_seekerId: { jobId, seekerId: seeker.id } },
      select: {
        id: true,
        status: true,
        unlockedAt: true,
        employerAction: true,
        employerActionAt: true,
        appliedAt: true,
      },
    })

    return {
      applied: Boolean(application),
      application,
    }
  }

  async findByJob(userId: string, jobId: string) {
    const job = await this.prisma.job.findUnique({ where: { id: jobId }, include: { employer: true } })
    if (!job) throw new NotFoundException('Job not found')

    const employer = await this.prisma.employerProfile.findUnique({ where: { userId } })
    if (!employer || employer.id !== job.employerId) throw new ForbiddenException('You can only view applications for your own jobs')

    const applications = await this.prisma.application.findMany({
      where: { jobId },
      orderBy: [{ matchScore: 'desc' }, { distanceMeters: 'asc' }, { appliedAt: 'desc' }],
      include: {
        seeker: {
          include: {
            skills: { include: { skill: true } },
          },
        },
      },
    })

    // Mask sensitive info for locked applications
    return sortCandidateCards(applications.map((app) => this.serializeApplication(app)))
  }

  async unlock(userId: string, applicationId: string) {
    const application = await this.prisma.application.findUnique({
      where: { id: applicationId },
      include: { job: { include: { employer: true } } },
    })
    if (!application) throw new NotFoundException('Application not found')

    const employer = await this.prisma.employerProfile.findUnique({ where: { userId } })
    if (!employer || employer.id !== application.job.employerId) throw new ForbiddenException('Only the job employer can unlock applications')
    if (application.unlockedAt) return this.prisma.application.findUnique({
      where: { id: applicationId },
      include: {
        seeker: { include: { skills: { include: { skill: true } } } },
      },
    })

    // Check credits
    if (employer.freeQuotaRemaining <= 0) throw new ForbiddenException('No credits remaining')

    // Deduct credit
    await this.prisma.employerProfile.update({
      where: { id: employer.id },
      data: { freeQuotaRemaining: employer.freeQuotaRemaining - 1 },
    })

    // Record transaction
    await this.prisma.creditTransaction.create({
      data: {
        employerId: employer.id,
        type: 'unlock_applicant' as any,
        credits: -1,
        applicationId,
        jobId: application.jobId,
      },
    })

    // Update application
    const unlocked = await this.prisma.application.update({
      where: { id: applicationId },
      data: { unlockedAt: new Date(), status: ApplicationStatus.unlocked },
      include: {
        job: true,
        seeker: { include: { skills: { include: { skill: true } } } },
      },
    })

    await this.notificationsService.notifyApplicationUnlocked(
      unlocked.seeker.userId,
      unlocked.job.title,
      application.job.employer.companyName,
    )

    return this.serializeApplication(unlocked)
  }

  async takeAction(userId: string, applicationId: string, action: 'hired' | 'rejected') {
    const application = await this.prisma.application.findUnique({
      where: { id: applicationId },
      include: { job: { include: { employer: true } } },
    })
    if (!application) throw new NotFoundException('Application not found')

    const employer = await this.prisma.employerProfile.findUnique({ where: { userId } })
    if (!employer || employer.id !== application.job.employerId) throw new ForbiddenException('Only the job employer can take action')

    const status = action === 'hired' ? ApplicationStatus.hired : ApplicationStatus.rejected

    const updated = await this.prisma.application.update({
      where: { id: applicationId },
      data: {
        status,
        employerAction: action === 'hired' ? 'hired' : 'rejected',
        employerActionAt: new Date(),
      },
      include: {
        seeker: true,
        job: true,
      },
    })

    if (action === 'hired') {
      await this.notificationsService.notifyApplicationHired(
        updated.seeker.userId,
        updated.job.title,
        application.job.employer.companyName,
      )
    }

    return updated
  }

  async logContact(userId: string, applicationId: string, method: 'call' | 'whatsapp') {
    const application = await this.prisma.application.findUnique({
      where: { id: applicationId },
      include: { job: true },
    })
    if (!application) throw new NotFoundException('Application not found')

    const employer = await this.prisma.employerProfile.findUnique({ where: { userId } })
    if (!employer || employer.id !== application.job.employerId) {
      throw new ForbiddenException('Only the job employer can log contact actions')
    }
    if (!application.unlockedAt) {
      throw new ForbiddenException('Unlock the application before contacting the candidate')
    }

    return this.prisma.application.update({
      where: { id: applicationId },
      data: {
        contactedAt: new Date(),
        contactMethod: method as ContactMethod,
      },
    })
  }

  async updateApplicationStatus(userId: string, applicationId: string, status: ApplicationStatus) {
    const application = await this.prisma.application.findUnique({
      where: { id: applicationId },
      include: { job: { include: { employer: true } } },
    })
    if (!application) throw new NotFoundException('Application not found')

    const employer = await this.prisma.employerProfile.findUnique({ where: { userId } })
    if (!employer || employer.id !== application.job.employerId) throw new ForbiddenException('Only the job employer can update application status')

    return this.prisma.application.update({
      where: { id: applicationId },
      data: { status },
      include: { job: { include: { category: true, employer: { include: { user: { select: { phone: true } } } }, location: true } } },
    })
  }

  private calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371e3
    const φ1 = (lat1 * Math.PI) / 180
    const φ2 = (lat2 * Math.PI) / 180
    const Δφ = ((lat2 - lat1) * Math.PI) / 180
    const Δλ = ((lon2 - lon1) * Math.PI) / 180
    const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) + Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2)
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
    return R * c
  }

  private serializeApplication(app: any) {
    if (app.unlockedAt) {
      return app
    }

    return {
      ...app,
      seeker: {
        ...app.seeker,
        fullName: maskCandidateName(app.seeker.fullName),
        phone: undefined,
        expectedSalaryMin: null,
        expectedSalaryMax: null,
      },
    }
  }
}
