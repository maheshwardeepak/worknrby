import type { SeekerAddress } from './addressTypes'

export type SkillOption = { id: string; name: string }
export type CategoryOption = { id: string; name: string; slug?: string }

export type ExperienceRow = {
  designation: string
  companyName: string
  durationMonths: number
  isCurrent: boolean
}

export type EducationRow = {
  degree: string
  institution: string
  year: string
}

export type SeekerProfileData = {
  fullName?: string
  areaName?: string
  latitude?: number
  longitude?: number
  expectedSalaryMin?: number
  expectedSalaryMax?: number
  totalExperienceMonths?: number
  availabilityStatus?: string
  profileStrengthScore?: number
  profileStrengthLabel?: string
  profileComplete?: boolean
  kycVerified?: boolean
  phone?: string
  email?: string | null
  emailVerified?: boolean
  phoneVerified?: boolean
  skills?: SkillOption[]
  experiences?: ExperienceRow[]
  education?: Array<EducationRow & { id?: string; year?: number }>
  addresses?: SeekerAddress[]
}

export type SeekerFormState = {
  fullName: string
  areaName: string
  expectedSalaryMin: string
  expectedSalaryMax: string
  totalExperienceMonths: number
  availabilityStatus: string
  selectedSkillIds: string[]
  experiences: ExperienceRow[]
  education: EducationRow[]
}
