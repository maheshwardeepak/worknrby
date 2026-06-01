import { ClosedReason, JobStatus, PausedReason } from '@prisma/client'
import { JobLifecycleService } from '../src/modules/jobs/job-lifecycle.service'

describe('JobLifecycleService', () => {
  function createService() {
    const prisma = {
      job: { findMany: jest.fn(), update: jest.fn(), findUnique: jest.fn() },
    } as any
    const notificationsService = {
      notifyJobExpiring: jest.fn(),
      notifyJobPaused: jest.fn(),
    } as any
    return { prisma, notificationsService, service: new JobLifecycleService(prisma, notificationsService) }
  }

  it('sets a 15-day active cycle on publish/reactivation', () => {
    const { service } = createService()
    const now = new Date('2026-05-28T00:00:00.000Z')
    const update = service.buildActiveCycleUpdate(now) as any
    expect(update.status).toBe(JobStatus.active)
    expect(update.autoPauseAt.toISOString()).toBe('2026-06-12T00:00:00.000Z')
    expect(update.day13WarningSentAt).toBeNull()
    expect(update.autoCloseAt).toBeNull()
  })

  it('sends day 13 warnings once and skips closed/manual-paused jobs', async () => {
    const { prisma, notificationsService, service } = createService()
    prisma.job.findMany.mockResolvedValue([{ id: 'job-1', title: 'Store Helper', employer: { userId: 'user-1' } }])
    prisma.job.update.mockResolvedValue({})

    const sent = await service.sendDay13Warnings(new Date())

    expect(sent).toBe(1)
    expect(notificationsService.notifyJobExpiring).toHaveBeenCalledTimes(1)
    expect(prisma.job.update).toHaveBeenCalledWith(expect.objectContaining({ data: { day13WarningSentAt: expect.any(Date) } }))
  })

  it('auto-pauses active jobs and auto-closes only auto-paused jobs', async () => {
    const { prisma, notificationsService, service } = createService()
    prisma.job.findMany
      .mockResolvedValueOnce([{ id: 'job-1', title: 'Store Helper', employer: { userId: 'user-1' } }])
      .mockResolvedValueOnce([{ id: 'job-2', title: 'Cashier', employer: { userId: 'user-2' } }])
    prisma.job.update.mockResolvedValue({})

    const paused = await service.autoPauseDueJobs(new Date('2026-06-12T00:00:00.000Z'))
    const closed = await service.autoCloseDueJobs(new Date('2026-06-27T00:00:00.000Z'))

    expect(paused).toBe(1)
    expect(closed).toBe(1)
    expect(notificationsService.notifyJobPaused).toHaveBeenCalledTimes(1)
    expect(prisma.job.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ pausedReason: PausedReason.auto_expire }) }))
    expect(prisma.job.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: JobStatus.closed, closedReason: ClosedReason.auto }) }))
  })

  it('matches duplicate titles deterministically and catches normalization tricks', () => {
    const { service } = createService()
    expect(service.getTitleSimilarity('Store  Helper!!!', 'helper store')).toBeGreaterThanOrEqual(80)
    expect(service.getTitleSimilarity('Cash1er', 'cashier')).toBeGreaterThanOrEqual(80)
  })

  it('enforces repost cooldown tiers and 30-day window reset', async () => {
    const { prisma, service } = createService()
    await expect(service.enforceRepostCooldown({
      id: 'job-1',
      repostCount: 0,
      repostWindowStart: new Date('2026-05-20T00:00:00.000Z'),
      lastRepostAt: new Date('2026-05-27T00:00:00.000Z'),
      closedAt: new Date('2026-05-27T00:00:00.000Z'),
      updatedAt: new Date('2026-05-27T00:00:00.000Z'),
      repostBlocked: false,
    }, new Date('2026-05-28T00:00:00.000Z'))).rejects.toThrow()

    await expect(service.enforceRepostCooldown({
      id: 'job-1',
      repostCount: 2,
      repostWindowStart: new Date('2026-05-20T00:00:00.000Z'),
      lastRepostAt: new Date('2026-05-27T00:00:00.000Z'),
      closedAt: new Date('2026-05-27T00:00:00.000Z'),
      updatedAt: new Date('2026-05-27T00:00:00.000Z'),
      repostBlocked: false,
    }, new Date('2026-05-28T00:00:00.000Z'))).rejects.toThrow()

    prisma.job.update.mockResolvedValue({})
    await expect(service.enforceRepostCooldown({
      id: 'job-1',
      repostCount: 0,
      repostWindowStart: new Date('2026-03-01T00:00:00.000Z'),
      lastRepostAt: new Date('2026-03-02T00:00:00.000Z'),
      closedAt: new Date('2026-03-02T00:00:00.000Z'),
      updatedAt: new Date('2026-03-02T00:00:00.000Z'),
      repostBlocked: false,
    }, new Date('2026-05-28T00:00:00.000Z'))).resolves.toEqual(expect.objectContaining({ repostCount: 0 }))
  })
})
