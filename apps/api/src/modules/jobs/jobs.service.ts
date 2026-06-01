import { Injectable, NotFoundException, ForbiddenException, ConflictException } from '@nestjs/common'
import { PrismaService } from '../../database/prisma.service'
import { CreateJobDto } from './dto/create-job.dto'
import { QueryJobDto } from './dto/query-job.dto'
import { PauseJobDto, CloseJobDto } from './dto/job-actions.dto'
import { PausedReason, ClosedReason, JobStatus, ExperienceRequired, ContactMethod, EmployerAction, SalaryMatch } from '@prisma/client'
import { NotificationsService } from '../notifications/notifications.service'
import { maskCandidateName, sortCandidateCards } from '@worknrby/shared/job-candidates'
import { MatchingService } from '../matching/matching.service'
import { JobLifecycleService } from './job-lifecycle.service'
import { QualityService } from '../quality/quality.service'

@Injectable()
export class JobsService {
  constructor(
    private prisma: PrismaService,
    private notificationsService: NotificationsService,
    private matchingService: MatchingService,
    private jobLifecycleService: JobLifecycleService,
    private qualityService: QualityService,
  ) {}

  /**
   * Calculate match score between a seeker and a job
   * Based on: skills match, salary match, experience match, distance
   */
  async calculateMatchScore(jobId: string, seekerId: string): Promise<number> {
    const [job, seeker] = await Promise.all([
      this.prisma.job.findUnique({
        where: { id: jobId },
        include: { skills: { include: { skill: true } } },
      }),
      this.prisma.seekerProfile.findUnique({
        where: { id: seekerId },
        include: { skills: { include: { skill: true } } },
      }),
    ])

    if (!job || !seeker) return 0

    let score = 0

    // Skills match (40 points)
    const jobSkillIds = job.skills.map((js) => js.skill.id)
    const seekerSkillIds = seeker.skills.map((ss) => ss.skill.id)
    const matchingSkills = jobSkillIds.filter((id) => seekerSkillIds.includes(id))
    if (jobSkillIds.length > 0) {
      score += (matchingSkills.length / jobSkillIds.length) * 40
    } else {
      score += 40 // No skills required, full points
    }

    // Salary match (25 points)
    if (seeker.expectedSalaryMin && seeker.expectedSalaryMax) {
      const jobAvgSalary = (job.salaryMin + job.salaryMax) / 2
      const seekerAvgSalary = (seeker.expectedSalaryMin + seeker.expectedSalaryMax) / 2
      if (jobAvgSalary >= seekerAvgSalary * 0.8) {
        score += 25
      } else if (jobAvgSalary >= seekerAvgSalary * 0.6) {
        score += 15
      } else {
        score += 5
      }
    } else {
      score += 25 // No salary expectation, full points
    }

    // Experience match (20 points)
    const expMap: Record<string, number[]> = {
      fresher: [0, 0],
      '1-2': [12, 24],
      '2-5': [24, 60],
      any: [0, 999],
    }
    const jobExpRange = expMap[job.experienceRequired] || [0, 999]
    const seekerExpMonths = seeker.totalExperienceMonths || 0

    if (jobExpRange[0] === 0 && jobExpRange[1] === 0) {
      // Fresher
      if (seekerExpMonths <= 6) score += 20
      else if (seekerExpMonths <= 12) score += 10
    } else if (jobExpRange[1] === 999) {
      // Any experience
      score += 20
    } else {
      if (seekerExpMonths >= jobExpRange[0] && seekerExpMonths <= jobExpRange[1]) {
        score += 20
      } else if (seekerExpMonths >= jobExpRange[0] * 0.5 && seekerExpMonths <= jobExpRange[1] * 1.5) {
        score += 10
      }
    }

    // Distance match (15 points) - will be calculated separately with actual coordinates
    // For now, give partial points; actual distance-based scoring happens in findAll
    score += 7.5

    return Math.min(100, Math.round(score))
  }

  /**
   * Get job freshness badge label
   */
  getJobFreshnessBadge(publishedAt: Date | null, status: JobStatus, autoCloseAt?: Date | null): string {
    if (!publishedAt) return 'New'
    
    const now = new Date()
    const hoursSincePublished = (now.getTime() - new Date(publishedAt).getTime()) / (1000 * 60 * 60)
    const daysSincePublished = hoursSincePublished / 24

    if (status === JobStatus.closed) return 'Closed'
    if (status === JobStatus.paused) return 'Paused'

    // Check if expiring soon (within 3 days)
    if (autoCloseAt) {
      const hoursUntilExpiry = (new Date(autoCloseAt).getTime() - now.getTime()) / (1000 * 60 * 60)
      if (hoursUntilExpiry > 0 && hoursUntilExpiry <= 72) {
        return 'Expiring soon'
      }
    }

    if (daysSincePublished === 0) return 'New'
    if (daysSincePublished < 1) return 'Posted today'
    if (daysSincePublished < 2) return 'Posted yesterday'
    if (daysSincePublished < 7) return `Posted ${Math.floor(daysSincePublished)} days ago`
    
    return `Posted ${Math.floor(daysSincePublished)} days ago`
  }

  /**
   * Get salary remark based on seeker expectations vs job salary
   */
  getSalaryRemark(jobSalaryMin: number, jobSalaryMax: number, seekerExpectedMin?: number, seekerExpectedMax?: number): string | null {
    if (!seekerExpectedMin || !seekerExpectedMax) return null

    const jobAvgSalary = (jobSalaryMin + jobSalaryMax) / 2
    const seekerAvgExpected = (seekerExpectedMin + seekerExpectedMax) / 2

    if (jobAvgSalary < seekerAvgExpected * 0.7) {
      return 'Below your expected salary'
    }
    if (jobAvgSalary >= seekerAvgExpected * 0.7 && jobAvgSalary < seekerAvgExpected) {
      return 'Slightly below expected'
    }
    if (jobAvgSalary >= seekerAvgExpected && jobAvgSalary <= seekerAvgExpected * 1.3) {
      return 'Matches your expectation'
    }
    if (jobAvgSalary > seekerAvgExpected * 1.3) {
      return 'Above your expected salary'
    }
    return null
  }

  async create(userId: string, dto: CreateJobDto) {
    // Verify user is an employer
    const employer = await this.prisma.employerProfile.findUnique({
      where: { userId },
      include: { user: true },
    })
    if (!employer) {
      throw new ForbiddenException('Only employers can post jobs')
    }
    if ((employer.user?.healthScore ?? 100) < 50) {
      throw new ForbiddenException('Your account requires manual review before posting new jobs')
    }

    const unresolvedHighReports = this.prisma.report
      ? await this.prisma.report.count({
          where: {
            reportedEmployerId: employer.id,
            severity: 'high',
            status: { in: ['pending', 'reviewing'] },
          },
        })
      : 0
    if (unresolvedHighReports > 0) {
      throw new ForbiddenException('New job posting is temporarily held due to unresolved high-severity reports')
    }

    const safetyScreening = this.qualityService.screenJobPosting({
      salaryMin: dto.salaryMin,
      salaryMax: dto.salaryMax,
      notes: dto.notes,
    })
    if (safetyScreening.hardBlockReasons.length > 0) {
      throw new ForbiddenException(`Job held for review: ${safetyScreening.hardBlockReasons.join('; ')}`)
    }

    // Get location details for denormalization
    const location = await this.prisma.employerLocation.findUnique({
      where: { id: dto.locationId },
    })
    if (!location) {
      throw new NotFoundException('Location not found')
    }

    const duplicate = await this.jobLifecycleService.findDuplicateJob({
      employerId: employer.id,
      categoryId: dto.categoryId,
      title: dto.title,
      latitude: location.latitude,
      longitude: location.longitude,
    })

    if (duplicate && !dto.ignoreDuplicateWarning && dto.closeDuplicateJobId !== duplicate.job.id) {
      throw new ConflictException({
        message: 'Possible duplicate job detected',
        code: 'DUPLICATE_JOB_DETECTED',
        duplicateJobId: duplicate.job.id,
        similarity: duplicate.similarity,
        distanceMeters: duplicate.distanceMeters,
      })
    }

    if (dto.closeDuplicateJobId) {
      await this.prisma.job.update({
        where: { id: dto.closeDuplicateJobId },
        data: {
          status: JobStatus.closed,
          closedAt: new Date(),
          closedReason: ClosedReason.repost,
        },
      })
    }

    const job = await this.prisma.job.create({
      data: {
        employerId: employer.id,
        locationId: dto.locationId,
        title: dto.title,
        categoryId: dto.categoryId,
        salaryMin: dto.salaryMin,
        salaryMax: dto.salaryMax,
        experienceRequired: dto.experienceRequired,
        workingHoursStart: dto.workingHoursStart,
        workingHoursEnd: dto.workingHoursEnd,
        workingDays: dto.workingDays,
        genderPreference: dto.genderPreference,
        notes: dto.notes,
        repostOfJobId: dto.repostOfJobId || null,
        duplicateOfJobId: duplicate?.job.id || null,
        latitude: location.latitude,
        longitude: location.longitude,
        areaName: location.areaName,
        status: 'active',
        isPublished: true,
        skills: {
          create: dto.skillIds.map((skillId) => ({ skillId })),
        },
      },
      include: {
        skills: { include: { skill: true } },
        category: true,
        employer: { include: { user: { select: { phone: true } } } },
        location: true,
      },
    })

    await this.jobLifecycleService.initializePublishedLifecycle(job.id)

    await this.matchingService.runForJob(job.id)

    return {
      ...job,
      safetyScreening: {
        status: safetyScreening.softFlagReasons.length > 0 ? 'soft_flag' : 'pass',
        reasons: safetyScreening.softFlagReasons,
      },
    }
  }

  async findAll(query: QueryJobDto, userId?: string) {
    if (userId) {
      const proactive = await this.matchingService.getMatchedJobsForSeeker(userId, query)
      if (proactive) {
        return proactive
      }
    }

    const { 
      page = 1, 
      limit = 20, 
      categoryId, 
      minSalary, 
      maxSalary, 
      latitude, 
      longitude, 
      radiusKm = 4,
      experienceRequired,
      sortBy = 'match_score',
      minMatchScore = 50
    } = query
    const skip = (page - 1) * limit

    const where: any = {
      status: JobStatus.active,
    }

    if (categoryId) {
      where.categoryId = categoryId
    }

    if (experienceRequired) {
      where.experienceRequired = experienceRequired
    }

    if (minSalary !== undefined || maxSalary !== undefined) {
      where.AND = []
      if (minSalary !== undefined) {
        where.AND.push({ salaryMax: { gte: minSalary } })
      }
      if (maxSalary !== undefined) {
        where.AND.push({ salaryMin: { lte: maxSalary } })
      }
    }

    // Get seeker profile for match score calculation and applied jobs exclusion
    let seekerProfile: any = null
    if (userId) {
      seekerProfile = await this.prisma.seekerProfile.findUnique({
        where: { userId },
        include: { skills: { include: { skill: true } } },
      })
    }

    // Exclude already applied jobs for seekers
    if (seekerProfile) {
      where.applications = {
        none: {
          seekerId: seekerProfile.id,
        },
      }
    }

    const [jobs, total] = await Promise.all([
      this.prisma.job.findMany({
        where,
        skip,
        take: limit,
        orderBy: { publishedAt: 'desc' },
        include: {
          skills: { include: { skill: true } },
          category: true,
          employer: {
            include: {
              user: { select: { phone: true } },
              gstNumbers: true,
            },
          },
          location: true,
        },
      }),
      this.prisma.job.count({ where }),
    ])

    // Process jobs with distance, match score, and other metadata
    const processedJobs = await Promise.all(
      jobs.map(async (job) => {
        let distanceMeters: number | null = null
        let matchScore = 0

        // Calculate distance if lat/lng provided
        if (latitude && longitude) {
          distanceMeters = this.calculateDistance(
            latitude,
            longitude,
            job.latitude,
            job.longitude
          )
        }

        // Filter by radius (4km default)
        if (distanceMeters !== null && distanceMeters > radiusKm * 1000) {
          return null
        }

        // Calculate match score if seeker profile exists
        if (seekerProfile) {
          matchScore = await this.calculateMatchScore(job.id, seekerProfile.id)
          
          // Apply distance-based scoring adjustment
          if (distanceMeters !== null) {
            const distanceScore = distanceMeters <= 1000 ? 15 : 
                                 distanceMeters <= 2000 ? 12 :
                                 distanceMeters <= 3000 ? 9 :
                                 distanceMeters <= 4000 ? 6 : 0
            // Recalculate with proper distance component
            const baseScore = await this.calculateMatchScore(job.id, seekerProfile.id)
            // Adjust: remove the default 7.5 distance points and add actual distance score
            matchScore = Math.min(100, Math.round(baseScore - 7.5 + distanceScore))
          }

          // Filter by minimum match score
          if (matchScore < minMatchScore) {
            return null
          }
        }

        // Get freshness badge
        const freshnessBadge = this.getJobFreshnessBadge(
          job.publishedAt,
          job.status as JobStatus,
          job.autoCloseAt
        )

        // Get salary remark if seeker has expectations
        let salaryRemark: string | null = null
        if (seekerProfile) {
          salaryRemark = this.getSalaryRemark(
            job.salaryMin,
            job.salaryMax,
            seekerProfile.expectedSalaryMin || undefined,
            seekerProfile.expectedSalaryMax || undefined
          )
        }

        // Check if employer is verified (has GST verified)
        const employerVerified = job.employer.gstNumbers?.some((gst: any) => gst.verified) || false

        // Check if employer has good response time
        const employerResponseBadge = job.employer.responseTimeMinutes 
          ? `${job.employer.responseTimeLabel || 'Quick'} response`
          : null

        return {
          ...job,
          distanceMeters,
          matchScore,
          freshnessBadge,
          salaryRemark,
          employerVerified,
          employerResponseBadge,
        }
      })
    )

    // Filter out null results (filtered by distance or match score)
    let filteredJobs = processedJobs.filter((j): j is NonNullable<typeof j> => j !== null)

    // Sort jobs based on sort preference
    filteredJobs.sort((a, b) => {
      switch (sortBy) {
        case 'match_score':
          // Match score descending, then distance ascending, then published date descending
          if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore
          if (a.distanceMeters && b.distanceMeters) {
            if (a.distanceMeters !== b.distanceMeters) return a.distanceMeters - b.distanceMeters
          }
          return new Date(b.publishedAt!).getTime() - new Date(a.publishedAt!).getTime()
        case 'distance':
          // Distance ascending
          if (a.distanceMeters && b.distanceMeters) {
            return a.distanceMeters - b.distanceMeters
          }
          return 0
        case 'salary_high':
          // Salary high to low
          const aAvg = (a.salaryMin + a.salaryMax) / 2
          const bAvg = (b.salaryMin + b.salaryMax) / 2
          return bAvg - aAvg
        case 'salary_low':
          // Salary low to high
          const aAvg2 = (a.salaryMin + a.salaryMax) / 2
          const bAvg2 = (b.salaryMin + b.salaryMax) / 2
          return aAvg2 - bAvg2
        case 'newest':
          // Newest first
          return new Date(b.publishedAt!).getTime() - new Date(a.publishedAt!).getTime()
        default:
          return 0
      }
    })

    // Prioritize verified seekers' matches (if seeker is KYC verified, boost their matches)
    if (seekerProfile?.kycVerified) {
      // Verified seekers get priority - already handled by match score calculation
    }

    return {
      data: filteredJobs,
      meta: {
        page,
        limit,
        total: filteredJobs.length,
        totalPages: Math.ceil(filteredJobs.length / limit),
      },
    }
  }

  async findOne(id: string) {
    const job = await this.prisma.job.findUnique({
      where: { id },
      include: {
        skills: { include: { skill: true } },
        category: true,
        employer: {
          include: {
            user: { select: { phone: true } },
          },
        },
        location: true,
      },
    })

    if (!job) {
      throw new NotFoundException('Job not found')
    }

    return job
  }

  async findByEmployer(userId: string) {
    const employer = await this.prisma.employerProfile.findUnique({
      where: { userId },
    })
    if (!employer) {
      throw new ForbiddenException('Only employers can view their jobs')
    }

    const jobs = await this.prisma.job.findMany({
      where: { employerId: employer.id },
      orderBy: { createdAt: 'desc' },
      include: {
        skills: { include: { skill: true } },
        category: true,
        location: true,
      },
    })

    return jobs
  }

  async getMatchedCandidates(userId: string, jobId: string) {
    const employer = await this.prisma.employerProfile.findUnique({ where: { userId } })
    if (!employer) throw new ForbiddenException('Only employers can view matched candidates')

    const job = await this.prisma.job.findUnique({
      where: { id: jobId },
      include: { employer: true },
    })
    if (!job) throw new NotFoundException('Job not found')
    if (job.employerId !== employer.id) throw new ForbiddenException('You can only view matched candidates for your own jobs')

    await this.matchingService.runForJob(jobId)

    const matches = await this.prisma.matchedCandidate.findMany({
      where: { jobId },
      include: {
        seeker: {
          include: {
            user: { select: { lastActiveAt: true } },
            skills: { include: { skill: true } },
          },
        },
      },
    })

    return matches
      .sort((a: any, b: any) => {
        if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore
        if (Number(b.seeker.kycVerified) !== Number(a.seeker.kycVerified)) return Number(b.seeker.kycVerified) - Number(a.seeker.kycVerified)
        if (a.distanceMeters !== b.distanceMeters) return a.distanceMeters - b.distanceMeters
        return new Date(b.seeker.user.lastActiveAt || 0).getTime() - new Date(a.seeker.user.lastActiveAt || 0).getTime()
      })
      .map((candidate) => this.serializeMatchedCandidate(candidate))
  }

  async unlockMatchedCandidate(userId: string, jobId: string, candidateId: string) {
    const { employer, candidate, job } = await this.assertMatchedCandidateAccess(userId, jobId, candidateId)
    if (candidate.isUnlocked) {
      return this.serializeMatchedCandidate(candidate)
    }
    if (employer.freeQuotaRemaining <= 0) {
      throw new ForbiddenException('No credits remaining')
    }

    await this.prisma.employerProfile.update({
      where: { id: employer.id },
      data: { freeQuotaRemaining: employer.freeQuotaRemaining - 1 },
    })

    await this.prisma.creditTransaction.create({
      data: {
        employerId: employer.id,
        type: 'unlock_candidate',
        credits: -1,
        jobId,
        seekerId: candidate.seekerId,
      },
    })

    const updated = await this.prisma.matchedCandidate.update({
      where: { id: candidateId },
      data: { isUnlocked: true, unlockedAt: new Date() },
      include: {
        seeker: { include: { skills: { include: { skill: true } } } },
      },
    })

    await this.notificationsService.notifyApplicationUnlocked(
      updated.seeker.userId,
      job.title,
      employer.companyName,
    )

    return this.serializeMatchedCandidate(updated)
  }

  async logMatchedCandidateContact(userId: string, jobId: string, candidateId: string, method: 'call' | 'whatsapp') {
    const { candidate } = await this.assertMatchedCandidateAccess(userId, jobId, candidateId)
    if (!candidate.isUnlocked) {
      throw new ForbiddenException('Unlock the candidate before contacting them')
    }

    return this.prisma.matchedCandidate.update({
      where: { id: candidateId },
      data: {
        contactedAt: new Date(),
        contactMethod: method as ContactMethod,
      },
    })
  }

  async markMatchedCandidateAction(userId: string, jobId: string, candidateId: string, action: 'hired' | 'rejected') {
    const { candidate, employer, job } = await this.assertMatchedCandidateAccess(userId, jobId, candidateId)
    const updated = await this.prisma.matchedCandidate.update({
      where: { id: candidateId },
      data: {
        employerAction: action as EmployerAction,
        employerActionAt: new Date(),
      },
      include: {
        seeker: true,
      },
    })

    if (action === 'hired') {
      await this.notificationsService.notifyApplicationHired(updated.seeker.userId, job.title, employer.companyName)
    }

    return updated
  }

  async pauseJob(userId: string, dto: PauseJobDto) {
    const employer = await this.prisma.employerProfile.findUnique({
      where: { userId },
    })
    if (!employer) {
      throw new ForbiddenException('Only employers can pause jobs')
    }

    const job = await this.prisma.job.findUnique({
      where: { id: dto.jobId },
      include: { employer: true },
    })
    if (!job) {
      throw new NotFoundException('Job not found')
    }
    if (job.employerId !== employer.id) {
      throw new ForbiddenException('You can only pause your own jobs')
    }
    if (job.status !== JobStatus.active) {
      throw new ForbiddenException('Only active jobs can be paused')
    }

    const updated = await this.prisma.job.update({
      where: { id: dto.jobId },
      data: {
        status: JobStatus.paused,
        pausedReason: dto.reason || PausedReason.employer,
        isManuallyPaused: (dto.reason || PausedReason.employer) === PausedReason.employer,
        autoCloseAt: null,
      },
      include: {
        skills: { include: { skill: true } },
        category: true,
        location: true,
      },
    })

    await this.matchingService.clearMatchesForJob(dto.jobId)

    return updated
  }

  async activateJob(userId: string, jobId: string) {
    const employer = await this.prisma.employerProfile.findUnique({
      where: { userId },
    })
    if (!employer) {
      throw new ForbiddenException('Only employers can activate jobs')
    }

    const job = await this.prisma.job.findUnique({
      where: { id: jobId },
      include: { employer: true },
    })
    if (!job) {
      throw new NotFoundException('Job not found')
    }
    if (job.employerId !== employer.id) {
      throw new ForbiddenException('You can only activate your own jobs')
    }
    if (job.status !== JobStatus.paused) {
      throw new ForbiddenException('Only paused jobs can be activated')
    }
    const updated = await this.prisma.job.update({
      where: { id: jobId },
      data: this.jobLifecycleService.buildActiveCycleUpdate(new Date()),
      include: {
        skills: { include: { skill: true } },
        category: true,
        location: true,
      },
    })

    await this.matchingService.runForJob(jobId)

    return updated
  }

  async keepActive(userId: string, jobId: string) {
    const employer = await this.prisma.employerProfile.findUnique({ where: { userId } })
    if (!employer) throw new ForbiddenException('Only employers can keep jobs active')
    const updated = await this.jobLifecycleService.keepActive(jobId, employer.id)
    return updated
  }

  async closeJob(userId: string, dto: CloseJobDto) {
    const employer = await this.prisma.employerProfile.findUnique({
      where: { userId },
    })
    if (!employer) {
      throw new ForbiddenException('Only employers can close jobs')
    }

    const job = await this.prisma.job.findUnique({
      where: { id: dto.jobId },
      include: { employer: true },
    })
    if (!job) {
      throw new NotFoundException('Job not found')
    }
    if (job.employerId !== employer.id) {
      throw new ForbiddenException('You can only close your own jobs')
    }
    if (job.status === JobStatus.closed) {
      throw new ForbiddenException('Closed jobs remain closed permanently')
    }

    const updated = await this.prisma.job.update({
      where: { id: dto.jobId },
      data: {
        status: JobStatus.closed,
        closedReason: dto.reason || ClosedReason.employer,
        closedAt: new Date(),
      },
      include: {
        skills: { include: { skill: true } },
        category: true,
        location: true,
      },
    })

    await this.matchingService.clearMatchesForJob(dto.jobId)

    return updated
  }

  async repostJob(userId: string, oldJobId: string) {
    const employer = await this.prisma.employerProfile.findUnique({
      where: { userId },
    })
    if (!employer) {
      throw new ForbiddenException('Only employers can repost jobs')
    }

    const oldJob = await this.prisma.job.findUnique({
      where: { id: oldJobId },
      include: { employer: true, skills: true },
    })
    if (!oldJob) {
      throw new NotFoundException('Job not found')
    }
    if (oldJob.employerId !== employer.id) {
      throw new ForbiddenException('You can only repost your own jobs')
    }
    if (oldJob.status !== JobStatus.closed) {
      throw new ForbiddenException('Only closed jobs can be reposted')
    }

    const cooldownInfo = await this.jobLifecycleService.enforceRepostCooldown(oldJob)

    // Create a new job based on the old one
    const newJob = await this.prisma.job.create({
      data: {
        employerId: employer.id,
        locationId: oldJob.locationId,
        title: oldJob.title,
        categoryId: oldJob.categoryId,
        salaryMin: oldJob.salaryMin,
        salaryMax: oldJob.salaryMax,
        experienceRequired: oldJob.experienceRequired,
        workingHoursStart: oldJob.workingHoursStart,
        workingHoursEnd: oldJob.workingHoursEnd,
        workingDays: oldJob.workingDays,
        genderPreference: oldJob.genderPreference,
        notes: oldJob.notes,
        latitude: oldJob.latitude,
        longitude: oldJob.longitude,
        areaName: oldJob.areaName,
        status: JobStatus.active,
        isPublished: true,
        repostOfJobId: oldJob.id,
        skills: {
          create: oldJob.skills.map((s) => ({ skillId: s.skillId })),
        },
      },
      include: {
        skills: { include: { skill: true } },
        category: true,
        location: true,
      },
    })
    await this.jobLifecycleService.initializePublishedLifecycle(newJob.id)

    await this.prisma.job.update({
      where: { id: oldJobId },
      data: {
        status: JobStatus.closed,
        closedReason: ClosedReason.repost,
        closedAt: new Date(),
        repostCount: cooldownInfo.repostCount + 1,
        repostWindowStart: cooldownInfo.windowStart,
        lastRepostAt: new Date(),
        repostCooldownUntil: null,
        repostBlocked: false,
      },
    })
    await this.matchingService.runForJob(newJob.id)

    return { newJob, oldJobClosed: true }
  }

  async saveJob(userId: string, jobId: string) {
    const seeker = await this.prisma.seekerProfile.findUnique({
      where: { userId },
    })
    if (!seeker) {
      throw new ForbiddenException('Only job seekers can save jobs')
    }

    const job = await this.prisma.job.findUnique({
      where: { id: jobId },
    })
    if (!job) {
      throw new NotFoundException('Job not found')
    }

    try {
      const saved = await this.prisma.savedJob.create({
        data: {
          seekerId: seeker.id,
          jobId,
        },
        include: {
          job: {
            include: {
              category: true,
              location: true,
              employer: { include: { user: { select: { phone: true } } } },
            },
          },
        },
      })
      return saved
    } catch (err: any) {
      if (err.code === 'P2002') {
        throw new ForbiddenException('Job already saved')
      }
      throw err
    }
  }

  async unsaveJob(userId: string, jobId: string) {
    const seeker = await this.prisma.seekerProfile.findUnique({
      where: { userId },
    })
    if (!seeker) {
      throw new ForbiddenException('Only job seekers can unsave jobs')
    }

    await this.prisma.savedJob.deleteMany({
      where: {
        seekerId: seeker.id,
        jobId,
      },
    })

    return { success: true }
  }

  async getSavedJobs(userId: string) {
    const seeker = await this.prisma.seekerProfile.findUnique({
      where: { userId },
    })
    if (!seeker) {
      throw new ForbiddenException('Only job seekers can view saved jobs')
    }

    const saved = await this.prisma.savedJob.findMany({
      where: { seekerId: seeker.id },
      orderBy: { savedAt: 'desc' },
      include: {
        job: {
          include: {
            category: true,
            location: true,
            employer: { include: { user: { select: { phone: true } } } },
            skills: { include: { skill: true } },
          },
        },
      },
    })

    return saved
  }

  private calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371e3 // Earth's radius in meters
    const φ1 = (lat1 * Math.PI) / 180
    const φ2 = (lat2 * Math.PI) / 180
    const Δφ = ((lat2 - lat1) * Math.PI) / 180
    const Δλ = ((lon2 - lon1) * Math.PI) / 180

    const a =
      Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
      Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2)
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))

    return R * c
  }

  private calculateMatchScoreFromProfiles(job: any, seeker: any, jobSkillIds: string[]): number {
    const seekerSkillIds = seeker.skills.map((skill: any) => skill.skillId)
    const matchingSkills = jobSkillIds.filter((id) => seekerSkillIds.includes(id))

    let score = 0
    if (jobSkillIds.length > 0) {
      score += (matchingSkills.length / jobSkillIds.length) * 40
    } else {
      score += 40
    }

    if (seeker.expectedSalaryMin && seeker.expectedSalaryMax) {
      const jobAvg = (job.salaryMin + job.salaryMax) / 2
      const seekerAvg = (seeker.expectedSalaryMin + seeker.expectedSalaryMax) / 2
      if (jobAvg >= seekerAvg * 0.8) score += 25
      else if (jobAvg >= seekerAvg * 0.6) score += 15
      else score += 5
    } else {
      score += 25
    }

    const expMap: Record<string, number[]> = {
      fresher: [0, 0],
      one_to_two: [12, 24],
      two_to_five: [24, 60],
      any: [0, 999],
      '1-2': [12, 24],
      '2-5': [24, 60],
    }
    const [minExp, maxExp] = expMap[String(job.experienceRequired)] || [0, 999]
    const seekerExp = seeker.totalExperienceMonths || 0

    if (maxExp === 0) {
      if (seekerExp <= 6) score += 20
      else if (seekerExp <= 12) score += 10
    } else if (maxExp === 999 || (seekerExp >= minExp && seekerExp <= maxExp)) {
      score += 20
    } else if (seekerExp >= minExp * 0.5 && seekerExp <= maxExp * 1.5) {
      score += 10
    }

    const distance = this.calculateDistance(seeker.latitude, seeker.longitude, job.latitude, job.longitude)
    if (distance <= 1000) score += 15
    else if (distance <= 2000) score += 12
    else if (distance <= 3000) score += 9
    else if (distance <= 4000) score += 6

    return Math.min(100, Math.round(score))
  }

  private getSalaryMatch(jobMin: number, jobMax: number, seekerMin?: number, seekerMax?: number): SalaryMatch {
    if (seekerMin && seekerMin > jobMax) return SalaryMatch.seeker_high
    if (seekerMax && seekerMax < jobMin) return SalaryMatch.seeker_low
    return SalaryMatch.match
  }

  private async assertMatchedCandidateAccess(userId: string, jobId: string, candidateId: string) {
    const employer = await this.prisma.employerProfile.findUnique({ where: { userId } })
    if (!employer) throw new ForbiddenException('Only employers can manage matched candidates')

    const [job, candidate] = await Promise.all([
      this.prisma.job.findUnique({ where: { id: jobId } }),
      this.prisma.matchedCandidate.findUnique({
        where: { id: candidateId },
        include: { seeker: { include: { skills: { include: { skill: true } } } } },
      }),
    ])

    if (!job) throw new NotFoundException('Job not found')
    if (!candidate || candidate.jobId !== jobId) throw new NotFoundException('Matched candidate not found')
    if (job.employerId !== employer.id) throw new ForbiddenException('You can only manage your own matched candidates')

    return { employer, candidate, job }
  }

  private serializeMatchedCandidate(candidate: any) {
    if (candidate.isUnlocked) {
      return candidate
    }

    return {
      ...candidate,
      seeker: {
        ...candidate.seeker,
        fullName: maskCandidateName(candidate.seeker.fullName),
        phone: undefined,
        expectedSalaryMin: null,
        expectedSalaryMax: null,
      },
    }
  }
}
