import { SeekerController } from '../src/modules/seeker/seeker.controller'

describe('SeekerController', () => {
  function createController() {
    const prisma = {
      seekerProfile: {
        findUnique: jest.fn(),
        upsert: jest.fn(),
        update: jest.fn(),
      },
      seekerSkill: { deleteMany: jest.fn(), create: jest.fn() },
      seekerExperience: { deleteMany: jest.fn(), create: jest.fn() },
      seekerEducation: { deleteMany: jest.fn(), create: jest.fn() },
    } as any

    const matchingService = {
      runForSeeker: jest.fn(),
    } as any

    return {
      prisma,
      matchingService,
      controller: new SeekerController(prisma, matchingService),
    }
  }

  it('triggers matching when skills update completes the profile', async () => {
    const { prisma, matchingService, controller } = createController()
    prisma.seekerProfile.findUnique
      .mockResolvedValueOnce({ id: 'seeker-1', profileComplete: false, activelyLooking: true, skills: [] })
      .mockResolvedValueOnce({
        id: 'seeker-1',
        fullName: 'Anita',
        areaName: 'Jaipur',
        expectedSalaryMin: 12000,
        expectedSalaryMax: 15000,
        skills: [{ id: '1' }, { id: '2' }],
        experiences: [],
        education: [],
      })
    prisma.seekerProfile.upsert.mockResolvedValue({ id: 'seeker-1' })
    prisma.seekerProfile.update.mockResolvedValue({})
    prisma.seekerSkill.deleteMany.mockResolvedValue({})
    prisma.seekerSkill.create.mockResolvedValue({})

    await controller.updateProfile(
      { user: { userId: 'user-1' } },
      { fullName: 'Anita', areaName: 'Jaipur', expectedSalaryMin: 12000, expectedSalaryMax: 15000, skills: ['1', '2'] } as any,
    )

    expect(matchingService.runForSeeker).toHaveBeenCalledWith('seeker-1')
  })
})
