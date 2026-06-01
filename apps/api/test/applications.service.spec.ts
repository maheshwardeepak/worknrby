import { ApplicationStatus } from '@prisma/client'
import { ApplicationsService } from '../src/modules/applications/applications.service'

describe('ApplicationsService', () => {
  function createService() {
    const prisma = {
      job: { findUnique: jest.fn() },
      employerProfile: { findUnique: jest.fn(), update: jest.fn() },
      application: { findMany: jest.fn(), findUnique: jest.fn(), update: jest.fn(), create: jest.fn(), findFirst: jest.fn() },
      creditTransaction: { create: jest.fn() },
      seekerProfile: { findUnique: jest.fn() },
      seekerSkill: { findMany: jest.fn() },
      jobSkill: { findMany: jest.fn() },
    } as any

    const notificationsService = {
      notifyApplicationUnlocked: jest.fn(),
      notifyApplicationHired: jest.fn(),
    } as any

    return {
      prisma,
      notificationsService,
      service: new ApplicationsService(prisma, notificationsService),
    }
  }

  it('masks locked application data and does not leak phone or full name', async () => {
    const { prisma, service } = createService()
    prisma.job.findUnique.mockResolvedValue({ id: 'job-1', employerId: 'emp-1', employer: { id: 'emp-1' } })
    prisma.employerProfile.findUnique.mockResolvedValue({ id: 'emp-1' })
    prisma.application.findMany.mockResolvedValue([
      {
        id: 'app-1',
        matchScore: 82,
        distanceMeters: 400,
        status: 'applied',
        appliedAt: '2026-05-28T08:00:00.000Z',
        salaryMatch: 'match',
        seeker: {
          id: 'seeker-1',
          fullName: 'Anita Sharma',
          phone: '9999999999',
          expectedSalaryMin: 12000,
          expectedSalaryMax: 18000,
          availabilityStatus: 'immediate',
          totalExperienceMonths: 24,
          skills: [],
        },
      },
    ])

    const result = await service.findByJob('user-1', 'job-1')

    expect(result[0].seeker.fullName).toBe('Anita S.')
    expect(result[0].seeker.phone).toBeUndefined()
    expect(result[0].seeker.expectedSalaryMin).toBeNull()
  })

  it('logs hired notifications but skips rejection notifications', async () => {
    const { prisma, notificationsService, service } = createService()
    const baseApplication = {
      id: 'app-1',
      jobId: 'job-1',
      seekerId: 'seeker-1',
      job: { employerId: 'emp-1', employer: { companyName: 'Acme Retail' }, title: 'Store Manager' },
      seeker: { userId: 'user-seeker' },
    }
    prisma.application.findUnique.mockResolvedValue(baseApplication)
    prisma.employerProfile.findUnique.mockResolvedValue({ id: 'emp-1' })
    prisma.application.update.mockResolvedValue({ ...baseApplication, status: ApplicationStatus.hired })

    await service.takeAction('user-1', 'app-1', 'hired')
    await service.takeAction('user-1', 'app-1', 'rejected')

    expect(notificationsService.notifyApplicationHired).toHaveBeenCalledTimes(1)
  })

  it('still allows manual apply when actively looking is off', async () => {
    const { prisma, service } = createService()
    prisma.seekerProfile.findUnique.mockResolvedValue({
      id: 'seeker-1',
      activelyLooking: false,
      latitude: 26.9,
      longitude: 75.8,
      expectedSalaryMin: 12000,
      expectedSalaryMax: 15000,
    })
    prisma.job.findUnique.mockResolvedValue({
      id: 'job-1',
      status: 'active',
      salaryMin: 10000,
      salaryMax: 15000,
      latitude: 26.9,
      longitude: 75.8,
      employer: {},
      category: { id: 'cat-1' },
      categoryId: 'cat-1',
    })
    prisma.application.findUnique.mockResolvedValue(null)
    prisma.application.findMany.mockResolvedValue([])
    prisma.application.findFirst.mockResolvedValue(null)
    prisma.seekerSkill.findMany.mockResolvedValue([{ skillId: 'skill-1' }])
    prisma.jobSkill.findMany.mockResolvedValue([{ skillId: 'skill-1' }])
    prisma.application.create.mockResolvedValue({ id: 'app-1', categoryNudge: null })

    await expect(service.apply('user-1', 'job-1')).resolves.toBeTruthy()
    expect(prisma.application.create).toHaveBeenCalled()
  })
})
