import type { SeekerFormState } from './profileTypes'
import { uniqueSkillIds } from './profileUtils'

export function cloneSeekerForm(form: SeekerFormState): SeekerFormState {
  return {
    ...form,
    selectedSkillIds: [...form.selectedSkillIds],
    experiences: form.experiences.map((e) => ({ ...e })),
    education: form.education.map((e) => ({ ...e })),
  }
}

export function seekerFormToPayload(form: SeekerFormState): Record<string, unknown> {
  return {
    fullName: form.fullName.trim(),
    expectedSalaryMin: form.expectedSalaryMin ? parseInt(form.expectedSalaryMin, 10) : undefined,
    expectedSalaryMax: form.expectedSalaryMax ? parseInt(form.expectedSalaryMax, 10) : undefined,
    totalExperienceMonths: form.totalExperienceMonths,
    availabilityStatus: form.availabilityStatus,
    skills: uniqueSkillIds(form.selectedSkillIds),
    experiences: form.experiences,
    education: form.education.map((e) => ({
      degree: e.degree,
      institution: e.institution || undefined,
      year: e.year ? parseInt(e.year, 10) : undefined,
    })),
  }
}

function normalizeForm(form: SeekerFormState): string {
  return JSON.stringify({
    fullName: form.fullName.trim(),
    expectedSalaryMin: form.expectedSalaryMin.trim(),
    expectedSalaryMax: form.expectedSalaryMax.trim(),
    totalExperienceMonths: form.totalExperienceMonths,
    availabilityStatus: form.availabilityStatus,
    selectedSkillIds: uniqueSkillIds(form.selectedSkillIds),
    experiences: form.experiences.map((e) => ({
      designation: e.designation.trim(),
      companyName: e.companyName.trim(),
      durationMonths: e.durationMonths,
      isCurrent: e.isCurrent,
    })),
    education: form.education.map((e) => ({
      degree: e.degree.trim(),
      institution: e.institution.trim(),
      year: e.year.trim(),
    })),
  })
}

export function isSeekerFormDirty(current: SeekerFormState, baseline: SeekerFormState): boolean {
  return normalizeForm(current) !== normalizeForm(baseline)
}
