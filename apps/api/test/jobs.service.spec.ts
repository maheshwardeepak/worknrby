import { JobsService } from '../src/modules/jobs/jobs.service'

describe('JobsService', () => {
  function createService() {
    const prisma = {
      employerProfile: { findUnique: jest.fn(), update: jest.fn() },
      employerLocation: { findUnique: jest.fn() },
      job: { findUnique: jest.fn(), create: jest.fn(), update: jest.fn() },
      seekerProfile: { findMany: jest.fn() },
      matchedCandidate: { upsert: jest.fn(), findMany: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
      creditTransaction: { create: jest.fn() },
    } as any

    const notificationsService = {
      notifyApplicationUnlocked: jest.fn(),
      notifyApplicationHired: jest.fn(),
    } as any

    const matchingService = {
      runForJob: jest.fn(),
      getMatchedJobsForSeeker: jest.fn(),
      clearMatchesForJob: jest.fn(),
    } as any

    const jobLifecycleService = {
      findDuplicateJob: jest.fn(),
      initializePublishedLifecycle: jest.fn(),
      buildActiveCycleUpdate: jest.fn().mockReturnValue({ status: 'active' }),
      keepActive: jest.fn(),
      enforceRepostCooldown: jest.fn(),
    } as any

    return {
      prisma,
      notificationsService,
      matchingService,
      jobLifecycleService,
      service: new JobsService(prisma, notificationsService, matchingService, jobLifecycleService),
    }
  }

  it('triggers scoped matching when a new job is posted', async () => {
    const { prisma, matchingService, jobLifecycleService, service } = createService()
    prisma.employerProfile.findUnique.mockResolvedValue({ id: 'emp-1' })
    prisma.employerLocation.findUnique.mockResolvedValue({ id: 'loc-1', latitude: 26.9, longitude: 75.8, areaName: 'Jaipur' })
    jobLifecycleService.findDuplicateJob.mockResolvedValue(null)
    prisma.job.create.mockResolvedValue({
      id: 'job-1',
      employerId: 'emp-1',
      skills: [],
      category: {},
      employer: { user: { phone: '9999999999' } },
      location: {},
    })

    await service.create('user-1', {
      title: 'Store Helper',
      categoryId: 'cat-1',
      skillIds: [],
      salaryMin: 10000,
      salaryMax: 15000,
      experienceRequired: 'any',
      locationId: 'loc-1',
      workingHoursStart: '09:00',
      workingHoursEnd: '18:00',
      workingDays: [1, 2],
      genderPreference: 'any',
      notes: null,
    } as any)

    expect(matchingService.runForJob).toHaveBeenCalledWith('job-1')
    expect(jobLifecycleService.initializePublishedLifecycle).toHaveBeenCalledWith('job-1')
  })

  it('rejects duplicate jobs unless employer explicitly closes the old one', async () => {
    const { prisma, jobLifecycleService, service } = createService()
    prisma.employerProfile.findUnique.mockResolvedValue({ id: 'emp-1' })
    prisma.employerLocation.findUnique.mockResolvedValue({ id: 'loc-1', latitude: 26.9, longitude: 75.8, areaName: 'Jaipur' })
    jobLifecycleService.findDuplicateJob.mockResolvedValue({ job: { id: 'old-job' }, similarity: 92, distanceMeters: 120 })

    await expect(service.create('user-1', {
      title: 'Store Helper',
      categoryId: 'cat-1',
      skillIds: [],
      salaryMin: 10000,
      salaryMax: 15000,
      experienceRequired: 'any',
      locationId: 'loc-1',
      workingHoursStart: '09:00',
      workingHoursEnd: '18:00',
      workingDays: [1, 2],
      genderPreference: 'any',
      notes: null,
    } as any)).rejects.toThrow()
  })

  it('prevents reactivation of closed jobs', async () => {
    const { prisma, service } = createService()
    prisma.employerProfile.findUnique.mockResolvedValue({ id: 'emp-1' })
    prisma.job.findUnique.mockResolvedValue({ id: 'job-1', employerId: 'emp-1', status: 'closed' })

    await expect(service.activateJob('user-1', 'job-1')).rejects.toThrow()
  })

  it('returns matched candidates locked and sorted before unlock', async () => {
    const { prisma, service } = createService()
    prisma.employerProfile.findUnique.mockResolvedValue({ id: 'emp-1', companyName: 'Acme Retail', freeQuotaRemaining: 3 })
    prisma.job.findUnique.mockResolvedValue({
      id: 'job-1',
      employerId: 'emp-1',
      salaryMin: 12000,
      salaryMax: 18000,
      latitude: 26.9,
      longitude: 75.8,
      experienceRequired: 'one_to_two',
      skills: [{ skillId: 's1' }],
    })
    prisma.seekerProfile.findMany.mockResolvedValue([
      {
        id: 'seeker-1',
        userId: 'user-seeker-1',
        fullName: 'Anita Sharma',
        latitude: 26.9,
        longitude: 75.81,
        totalExperienceMonths: 24,
        availabilityStatus: 'immediate',
        skills: [{ skillId: 's1', skill: { id: 's1', name: 'Sales' } }],
      },
    ])
    prisma.matchedCandidate.findMany.mockResolvedValue([
      {
        id: 'mc-1',
        jobId: 'job-1',
        seekerId: 'seeker-1',
        matchScore: 92,
        distanceMeters: 200,
        salaryMatch: 'match',
        isUnlocked: false,
        matchedAt: '2026-05-28T09:00:00.000Z',
        seeker: {
          id: 'seeker-1',
          fullName: 'Anita Sharma',
          phone: '9999999999',
          expectedSalaryMin: 12000,
          expectedSalaryMax: 18000,
          totalExperienceMonths: 24,
          availabilityStatus: 'immediate',
          skills: [{ skill: { id: 's1', name: 'Sales' } }],
        },
      },
    ])

    const result = await service.getMatchedCandidates('user-1', 'job-1')

    expect(result[0].seeker.fullName).toBe('Anita S.')
    expect(result[0].seeker.phone).toBeUndefined()
  })
})
