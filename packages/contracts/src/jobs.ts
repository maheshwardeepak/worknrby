// ============================================
// Worknrby Jobs API Contracts
// ============================================

import { z } from 'zod';
import { ExperienceRequired, GenderPreference } from '@worknrby/shared';

// --------------------------------------------
// Create Job
// --------------------------------------------
export const createJobSchema = z.object({
  title: z.string().min(3).max(200),
  categoryId: z.string().uuid(),
  skillIds: z.array(z.string().uuid()).min(2).max(10),
  salaryMin: z.number().min(5000).max(100000),
  salaryMax: z.number().min(5000).max(100000),
  experienceRequired: z.nativeEnum(ExperienceRequired),
  locationId: z.string().uuid(),
  workingHoursStart: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  workingHoursEnd: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  workingDays: z.array(z.number().min(1).max(7)).min(1).max(7),
  genderPreference: z.nativeEnum(GenderPreference).default(GenderPreference.ANY),
  notes: z.string().max(500).optional().nullable(),
  closeDuplicateJobId: z.string().uuid().optional(),
  ignoreDuplicateWarning: z.boolean().optional(),
  repostOfJobId: z.string().uuid().optional(),
}).refine((data) => data.salaryMax >= data.salaryMin, {
  message: 'Maximum salary must be greater than or equal to minimum salary',
  path: ['salaryMax'],
});

// --------------------------------------------
// Job Actions
// --------------------------------------------
export const pauseJobSchema = z.object({
  jobId: z.string().uuid(),
});

export const playJobSchema = z.object({
  jobId: z.string().uuid(),
});

export const keepActiveJobSchema = z.object({
  jobId: z.string().uuid(),
});

export const closeJobSchema = z.object({
  jobId: z.string().uuid(),
  reason: z.enum(['employer', 'hired', 'other']).default('employer'),
});

export const repostJobSchema = z.object({
  oldJobId: z.string().uuid(),
  ...createJobSchema.shape,
});

// --------------------------------------------
// Apply to Job
// --------------------------------------------
export const applyToJobSchema = z.object({
  jobId: z.string().uuid(),
});

// --------------------------------------------
// Save/Unsave Job
// --------------------------------------------
export const saveJobSchema = z.object({
  jobId: z.string().uuid(),
});

export const unsaveJobSchema = z.object({
  jobId: z.string().uuid(),
});

// --------------------------------------------
// Job Feed Filters
// --------------------------------------------
export const jobFeedFiltersSchema = z.object({
  categoryIds: z.array(z.string().uuid()).optional(),
  salaryMin: z.number().min(0).optional(),
  salaryMax: z.number().min(0).optional(),
  experience: z.array(z.nativeEnum(ExperienceRequired)).optional(),
  sortBy: z.enum(['best_match', 'nearest', 'newest', 'salary_high_low']).default('best_match'),
  page: z.number().min(1).default(1),
  limit: z.number().min(1).max(100).default(20),
});

// --------------------------------------------
// Employer Candidate Actions
// --------------------------------------------
export const unlockCandidateSchema = z.object({
  jobId: z.string().uuid(),
  seekerId: z.string().uuid(),
});

export const markCandidateActionSchema = z.object({
  jobId: z.string().uuid(),
  seekerId: z.string().uuid(),
  action: z.enum(['hired', 'rejected']),
});

export const contactCandidateSchema = z.object({
  jobId: z.string().uuid(),
  seekerId: z.string().uuid(),
  method: z.enum(['call', 'whatsapp']),
});

// --------------------------------------------
// Type Exports
// --------------------------------------------
export type CreateJob = z.infer<typeof createJobSchema>;
export type PauseJob = z.infer<typeof pauseJobSchema>;
export type PlayJob = z.infer<typeof playJobSchema>;
export type KeepActiveJob = z.infer<typeof keepActiveJobSchema>;
export type CloseJob = z.infer<typeof closeJobSchema>;
export type RepostJob = z.infer<typeof repostJobSchema>;
export type ApplyToJob = z.infer<typeof applyToJobSchema>;
export type SaveJob = z.infer<typeof saveJobSchema>;
export type UnsaveJob = z.infer<typeof unsaveJobSchema>;
export type JobFeedFilters = z.infer<typeof jobFeedFiltersSchema>;
export type UnlockCandidate = z.infer<typeof unlockCandidateSchema>;
export type MarkCandidateAction = z.infer<typeof markCandidateActionSchema>;
export type ContactCandidate = z.infer<typeof contactCandidateSchema>;
