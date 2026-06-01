import type { SeekerFormState, SeekerProfileData, SkillOption } from './profileTypes'

/** Remove duplicate skill ids while preserving order. */
export function uniqueSkillIds(ids: string[]): string[] {
  const seen = new Set<string>()
  return ids.filter((id) => {
    if (!id || seen.has(id)) return false
    seen.add(id)
    return true
  })
}

/** Dedupe skills by id, then by normalized name (first wins). */
export function dedupeSkills(skills: SkillOption[]): SkillOption[] {
  const seenIds = new Set<string>()
  const seenNames = new Set<string>()
  return skills.filter((skill) => {
    if (seenIds.has(skill.id)) return false
    const nameKey = skill.name.trim().toLowerCase()
    if (seenNames.has(nameKey)) return false
    seenIds.add(skill.id)
    seenNames.add(nameKey)
    return true
  })
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(email.trim())
}

export function validateSeekerForm(form: SeekerFormState): string | null {
  if (!form.fullName.trim() || form.fullName.trim().length < 2) {
    return 'Full name is required (at least 2 characters).'
  }
  if (!/^[A-Za-z ]+$/.test(form.fullName.trim())) {
    return 'Full name can only contain letters and spaces.'
  }
  const min = form.expectedSalaryMin ? parseInt(form.expectedSalaryMin, 10) : undefined
  const max = form.expectedSalaryMax ? parseInt(form.expectedSalaryMax, 10) : undefined
  if (min !== undefined && max !== undefined && !Number.isNaN(min) && !Number.isNaN(max) && min > max) {
    return 'Minimum salary cannot be greater than maximum salary.'
  }
  if (form.totalExperienceMonths < 0 || Number.isNaN(form.totalExperienceMonths)) {
    return 'Experience must be a valid number of months.'
  }
  if (uniqueSkillIds(form.selectedSkillIds).length < 2) {
    return 'Please select at least 2 skills.'
  }
  return null
}

export type CompletionBreakdown = {
  percent: number
  filled: number
  total: number
  items: Array<{ label: string; done: boolean }>
}

export function computeProfileCompletion(
  profile: SeekerProfileData | null,
  form: SeekerFormState,
): CompletionBreakdown {
  const items = [
    { label: 'Full name', done: Boolean(form.fullName.trim()) },
    {
      label: 'Job search location',
      done: Boolean(
        profile?.addresses?.some((a) => a.isPrimary) || profile?.areaName?.trim() || form.areaName.trim(),
      ),
    },
    { label: 'Phone verified', done: Boolean(profile?.phoneVerified) },
    { label: 'Email verified', done: Boolean(profile?.emailVerified) },
    { label: 'Salary range', done: Boolean(form.expectedSalaryMin && form.expectedSalaryMax) },
    { label: 'Skills (2+)', done: uniqueSkillIds(form.selectedSkillIds).length >= 2 },
    { label: 'Availability', done: Boolean(form.availabilityStatus) },
    { label: 'Work experience', done: form.experiences.length > 0 },
    { label: 'Education', done: form.education.length > 0 },
    { label: 'Identity (KYC)', done: Boolean(profile?.kycVerified) },
  ]
  const filled = items.filter((i) => i.done).length
  const total = items.length
  const percent = Math.round((filled / total) * 100)
  return { percent, filled, total, items }
}

export const AVAILABILITY_OPTIONS = [
  { value: 'immediate', label: 'Immediate' },
  { value: 'within_7_days', label: 'Within 7 days' },
  { value: 'within_15_days', label: 'Within 15 days' },
  { value: 'within_30_days', label: 'Within 30 days' },
  { value: 'not_sure', label: 'Not sure' },
] as const
