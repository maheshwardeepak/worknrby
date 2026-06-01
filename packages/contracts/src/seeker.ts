// ============================================
// Worknrby Seeker API Contracts
// ============================================

import { z } from 'zod';
import { AvailabilityStatus } from '@worknrby/shared';

// --------------------------------------------
// Create/Update Seeker Profile
// --------------------------------------------
export const createSeekerProfileSchema = z.object({
  fullName: z.string().min(2).max(100),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  areaName: z.string().max(200).optional(),
  expectedSalaryMin: z.number().min(0).optional().nullable(),
  expectedSalaryMax: z.number().min(0).optional().nullable(),
  totalExperienceMonths: z.number().min(0).default(0),
  availabilityStatus: z.nativeEnum(AvailabilityStatus).default(AvailabilityStatus.NOT_SURE),
});

export const updateSeekerProfileSchema = createSeekerProfileSchema.partial();

// --------------------------------------------
// Update Location
// --------------------------------------------
export const updateLocationSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  areaName: z.string().max(200).optional(),
});

// --------------------------------------------
// Toggle Actively Looking
// --------------------------------------------
export const toggleActivelyLookingSchema = z.object({
  activelyLooking: z.boolean(),
});

// --------------------------------------------
// Skills
// --------------------------------------------
export const setSkillsSchema = z.object({
  skillIds: z.array(z.string().uuid()).min(3).max(15),
});

// --------------------------------------------
// Experience
// --------------------------------------------
export const addExperienceSchema = z.object({
  designation: z.string().min(1).max(100),
  companyName: z.string().min(1).max(200),
  durationMonths: z.number().min(1).max(600),
  isCurrent: z.boolean().default(false),
});

export const updateExperienceSchema = addExperienceSchema.partial();

// --------------------------------------------
// Education
// --------------------------------------------
export const setEducationSchema = z.object({
  degree: z.string().min(1).max(100),
  institution: z.string().max(200).optional().nullable(),
  year: z.number().min(1900).max(new Date().getFullYear()).optional().nullable(),
});

// --------------------------------------------
// Availability
// --------------------------------------------
export const updateAvailabilitySchema = z.object({
  availabilityStatus: z.nativeEnum(AvailabilityStatus),
});

// --------------------------------------------
// KYC
// --------------------------------------------
export const initiateKycSchema = z.object({
  provider: z.enum(['hyperverge', 'idfy']),
});

export const kycCallbackSchema = z.object({
  kycRef: z.string(),
  verified: z.boolean(),
  refHash: z.string(),
  provider: z.enum(['hyperverge', 'idfy']),
});

// --------------------------------------------
// Type Exports
// --------------------------------------------
export type CreateSeekerProfile = z.infer<typeof createSeekerProfileSchema>;
export type UpdateSeekerProfile = z.infer<typeof updateSeekerProfileSchema>;
export type UpdateLocation = z.infer<typeof updateLocationSchema>;
export type ToggleActivelyLooking = z.infer<typeof toggleActivelyLookingSchema>;
export type SetSkills = z.infer<typeof setSkillsSchema>;
export type AddExperience = z.infer<typeof addExperienceSchema>;
export type UpdateExperience = z.infer<typeof updateExperienceSchema>;
export type SetEducation = z.infer<typeof setEducationSchema>;
export type UpdateAvailability = z.infer<typeof updateAvailabilitySchema>;
export type InitiateKyc = z.infer<typeof initiateKycSchema>;
export type KycCallback = z.infer<typeof kycCallbackSchema>;