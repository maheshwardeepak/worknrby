import { MatchingService } from '../src/modules/matching/matching.service'

describe('MatchingService', () => {
  function createService() {
    const prisma = {
      skillEquivalence: { findMany: jest.fn() },
      job: { findUnique: jest.fn(), findMany: jest.fn() },
      seekerProfile: { findUnique: jest.fn(), findMany: jest.fn() },
      matchedCandidate: { upsert: jest.fn(), deleteMany: jest.fn(), findMany: jest.fn() },
      $queryRawUnsafe: jest.fn(),
    } as any

    return {
      prisma,
      service: new MatchingService(prisma),
    }
  }

  it('uses PostGIS ST_DWithin with an exact 4000 meter radius', () => {
    const { service } = createService()
    expect(service.getJobScopedDistanceQuery()).toContain('ST_DWithin')
    expect(service.getJobScopedDistanceQuery()).toContain('$2')
    expect(service.getSeekerScopedDistanceQuery()).toContain('::geography')
    expect(service.getMatchRadiusMeters()).toBe(4000)
  })

  it('builds a precomputed equivalence graph and counts equivalent skills in score', async () => {
    const { prisma, service } = createService()
    prisma.skillEquivalence.findMany.mockResolvedValue([
      { skillId: 'a', equivalentSkillId: 'b' },
      { skillId: 'b', equivalentSkillId: 'c' },
    ])
    await service.refreshSkillGraph()

    const result = service.evaluateSkillScore(['a', 'x'], ['c', 'x'])

    expect(result.score).toBe(100)
    expect(result.matchedSkillIds).toEqual(['a', 'x'])
  })

  it('includes 50 percent matches and hides below-threshold matches', () => {
    const { service } = createService()

    expect(service.evaluateSkillScore(['a', 'b'], ['a']).score).toBe(50)
    expect(service.evaluateSkillScore(['a', 'b'], []).score).toBe(0)
    expect(service.getMatchThreshold()).toBe(50)
  })

  it('returns salary labels without making visibility decisions from salary', () => {
    const { service } = createService()

    expect(service.getSalaryComparison(10000, 15000, 16000, 20000)).toBe('seeker_high')
    expect(service.getSalaryComparison(10000, 15000, 5000, 9000)).toBe('seeker_low')
    expect(service.getSalaryComparison(10000, 15000, 12000, 14000)).toBe('match')
  })

  it('removes proactive matches when actively looking is off', async () => {
    const { prisma, service } = createService()
    prisma.seekerProfile.findUnique.mockResolvedValue({
      id: 'seeker-1',
      activelyLooking: false,
      profileComplete: true,
    })
    prisma.matchedCandidate.deleteMany.mockResolvedValue({ count: 3 })

    const result = await service.runForSeeker('seeker-1')

    expect(prisma.matchedCandidate.deleteMany).toHaveBeenCalledWith({ where: { seekerId: 'seeker-1' } })
    expect(result).toEqual({ upserts: 0, removed: 3 })
  })

  it('upserts instead of duplicating and deletes stale records for scoped reruns', async () => {
    const { prisma, service } = createService()
    prisma.skillEquivalence.findMany.mockResolvedValue([])
    await service.refreshSkillGraph()
    prisma.job.findUnique.mockResolvedValue({
      id: 'job-1',
      status: 'active',
      isPublished: true,
      salaryMin: 10000,
      salaryMax: 15000,
      skills: [{ skillId: 'skill-1', skill: { id: 'skill-1', name: 'Sales' } }],
    })
    prisma.$queryRawUnsafe.mockResolvedValue([{ seekerId: 'seeker-1', distanceMeters: 500 }])
    prisma.seekerProfile.findMany.mockResolvedValue([
      {
        id: 'seeker-1',
        expectedSalaryMin: 12000,
        expectedSalaryMax: 14000,
        skills: [{ skillId: 'skill-1', skill: { id: 'skill-1', name: 'Sales' } }],
        user: { lastActiveAt: new Date() },
      },
    ])
    prisma.matchedCandidate.deleteMany.mockResolvedValue({ count: 0 })

    const result = await service.runForJob('job-1')

    expect(prisma.matchedCandidate.upsert).toHaveBeenCalledTimes(1)
    expect(prisma.matchedCandidate.deleteMany).toHaveBeenCalled()
    expect(result.upserts).toBe(1)
  })
})
