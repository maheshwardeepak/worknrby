export type CandidateFilter =
  | 'all'
  | 'strong'
  | 'new_today'
  | 'unlocked'
  | 'not_interested'
  | 'available_immediate'
  | 'available_7days'
  | 'available_15days'
  | 'available_30days'

export type CandidateListKind = 'applications' | 'matched'

export interface CandidateSeekerLike {
  fullName: string
  availabilityStatus?: string | null
}

export interface CandidateCardLike {
  id: string
  matchScore: number
  distanceMeters: number
  status?: string | null
  employerAction?: string | null
  appliedAt?: string | null
  matchedAt?: string | null
  unlockedAt?: string | null
  seeker: CandidateSeekerLike
}

export function maskCandidateName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'Unknown'
  const firstName = parts[0]
  const lastInitial = parts.length > 1 ? ` ${parts[parts.length - 1][0]}.` : ''
  return `${firstName}${lastInitial}`
}

export function sortCandidateCards<T extends CandidateCardLike>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore
    return a.distanceMeters - b.distanceMeters
  })
}

export function filterCandidateCards<T extends CandidateCardLike>(
  items: T[],
  filter: CandidateFilter,
  listKind: CandidateListKind,
  now = new Date(),
): T[] {
  let filtered = [...items]
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())

  switch (filter) {
    case 'all':
      filtered = filtered.filter((item) => {
        const currentStatus = listKind === 'applications' ? item.status : item.employerAction
        return currentStatus !== 'rejected'
      })
      break
    case 'strong':
      filtered = filtered.filter((item) => item.matchScore >= 70)
      break
    case 'new_today':
      filtered = filtered.filter((item) => {
        const source = listKind === 'applications' ? item.appliedAt : item.matchedAt
        return source ? new Date(source) >= todayStart : false
      })
      break
    case 'unlocked':
      filtered = filtered.filter((item) => Boolean(item.unlockedAt))
      break
    case 'not_interested':
      filtered = filtered.filter((item) => {
        const currentStatus = listKind === 'applications' ? item.status : item.employerAction
        return currentStatus === 'rejected'
      })
      break
    case 'available_immediate':
      filtered = filtered.filter((item) => item.seeker.availabilityStatus === 'immediate')
      break
    case 'available_7days':
      filtered = filtered.filter((item) => item.seeker.availabilityStatus === 'within_7_days')
      break
    case 'available_15days':
      filtered = filtered.filter((item) => item.seeker.availabilityStatus === 'within_15_days')
      break
    case 'available_30days':
      filtered = filtered.filter((item) => item.seeker.availabilityStatus === 'within_30_days')
      break
  }

  return sortCandidateCards(filtered)
}

export function getPostedAgeLabel(createdAt: string, now = new Date()): string {
  const created = new Date(createdAt)
  const diffMs = now.getTime() - created.getTime()
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))
  if (diffDays <= 0) return 'Posted today'
  if (diffDays === 1) return 'Posted yesterday'
  return `Posted ${diffDays} days ago`
}

export function getExpiryLabel(autoCloseAt?: string | Date | null, now = new Date()): string {
  if (!autoCloseAt) return 'Expiry not set'
  const expiry = new Date(autoCloseAt)
  const diffMs = expiry.getTime() - now.getTime()
  if (diffMs <= 0) return `Expired ${expiry.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`

  const diffHours = Math.ceil(diffMs / (1000 * 60 * 60))
  if (diffHours < 24) return `Expires in ${diffHours}h`

  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24))
  return `Expires in ${diffDays} days`
}

export function getJobMenuActions() {
  return ['Pause job', 'Close job', 'Repost with changes'] as const
}

export function buildWhatsappMessage(seekerName: string, jobTitle: string, companyName: string): string {
  return `Hi ${seekerName}, this is regarding the ${jobTitle} role at ${companyName}. We reviewed your profile and would like to discuss next steps.`
}

export function buildWhatsappUrl(phone: string, seekerName: string, jobTitle: string, companyName: string): string {
  return `https://wa.me/${phone}?text=${encodeURIComponent(buildWhatsappMessage(seekerName, jobTitle, companyName))}`
}

export function buildReportContext(jobId: string, seekerId: string) {
  return { jobId, seekerId }
}
