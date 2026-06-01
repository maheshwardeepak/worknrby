import {
  buildReportContext,
  buildWhatsappMessage,
  filterCandidateCards,
  getExpiryLabel,
  getJobMenuActions,
  getPostedAgeLabel,
  maskCandidateName,
  sortCandidateCards,
} from '../../../packages/shared/src/job-candidates'

describe('job candidate helpers', () => {
  const now = new Date('2026-05-28T10:00:00.000Z')
  const cards = [
    {
      id: 'a',
      matchScore: 80,
      distanceMeters: 900,
      status: 'applied',
      unlockedAt: '2026-05-28T08:00:00.000Z',
      appliedAt: '2026-05-28T07:00:00.000Z',
      seeker: { fullName: 'Anita Sharma', availabilityStatus: 'immediate' },
    },
    {
      id: 'b',
      matchScore: 80,
      distanceMeters: 1200,
      status: 'rejected',
      appliedAt: '2026-05-27T07:00:00.000Z',
      seeker: { fullName: 'Bharat Verma', availabilityStatus: 'within_7_days' },
    },
    {
      id: 'c',
      matchScore: 65,
      distanceMeters: 200,
      employerAction: 'rejected',
      matchedAt: '2026-05-28T09:00:00.000Z',
      seeker: { fullName: 'Charu Singh', availabilityStatus: 'within_30_days' },
    },
  ]

  it('masks names and keeps menu limited to the allowed actions', () => {
    expect(maskCandidateName('Anita Sharma')).toBe('Anita S.')
    expect(getJobMenuActions()).toEqual(['Pause job', 'Close job', 'Repost with changes'])
  })

  it('sorts by match score then distance', () => {
    expect(sortCandidateCards(cards as any).map((item) => item.id)).toEqual(['a', 'b', 'c'])
  })

  it('filters within the current dataset and keeps rejected hidden from all by default', () => {
    expect(filterCandidateCards(cards.slice(0, 2) as any, 'all', 'applications', now).map((item) => item.id)).toEqual(['a'])
    expect(filterCandidateCards(cards.slice(0, 2) as any, 'unlocked', 'applications', now).map((item) => item.id)).toEqual(['a'])
    expect(filterCandidateCards(cards.slice(0, 2) as any, 'new_today', 'applications', now).map((item) => item.id)).toEqual(['a'])
    expect(filterCandidateCards(cards.slice(0, 2) as any, 'not_interested', 'applications', now).map((item) => item.id)).toEqual(['b'])
    expect(filterCandidateCards(cards.slice(2) as any, 'not_interested', 'matched', now).map((item) => item.id)).toEqual(['c'])
  })

  it('builds summary labels, whatsapp content, and report context', () => {
    expect(getPostedAgeLabel('2026-05-27T10:00:00.000Z', now)).toBe('Posted yesterday')
    expect(getExpiryLabel('2026-05-30T10:00:00.000Z', now)).toBe('Expires in 2 days')
    expect(buildWhatsappMessage('Anita Sharma', 'Store Manager', 'Acme Retail')).toContain('Store Manager')
    expect(buildWhatsappMessage('Anita Sharma', 'Store Manager', 'Acme Retail')).toContain('Acme Retail')
    expect(buildReportContext('job-1', 'seeker-1')).toEqual({ jobId: 'job-1', seekerId: 'seeker-1' })
  })
})
