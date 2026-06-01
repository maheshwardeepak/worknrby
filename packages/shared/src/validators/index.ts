// ============================================
// Worknrby Shared Validators (Zod schemas)
// ============================================

import { z } from 'zod';
import {
  AccountType,
  ExperienceRequired,
  GenderPreference,
  ApplicationStatus,
  ContactMethod,
  EmployerAction,
  SalaryMatch,
  CreditTransactionType,
  PaymentStatus,
  ReportSeverity,
  ReportStatus,
  AvailabilityStatus,
  JobStatus,
  PausedReason,
  ClosedReason,
} from '../enums';
import {
  MIN_NAME_LENGTH,
  MAX_NAME_LENGTH,
  MAX_PHONE_LENGTH,
  MAX_ADDITIONAL_NOTES_LENGTH,
  MIN_SALARY,
  MAX_SALARY,
  MIN_SKILLS_PER_JOB,
  MAX_SKILLS_PER_JOB,
  DEFAULT_WORKING_HOURS_START,
  DEFAULT_WORKING_HOURS_END,
} from '../constants';

// --------------------------------------------
// Phone Validation
// --------------------------------------------
export const phoneSchema = z
  .string()
  .min(10, 'Phone number must be at least 10 digits')
  .max(MAX_PHONE_LENGTH, 'Phone number is too long')
  .regex(/^[6-9]\d{9}$/, 'Invalid Indian mobile number');

// --------------------------------------------
// Email Validation (optional)
// --------------------------------------------
export const emailSchema = z
  .string()
  .email('Invalid email address')
  .nullable()
  .optional();

// --------------------------------------------
// Name Validation
// --------------------------------------------
export const nameSchema = z
  .string()
  .min(MIN_NAME_LENGTH, `Name must be at least ${MIN_NAME_LENGTH} characters`)
  .max(MAX_NAME_LENGTH, `Name must be at most ${MAX_NAME_LENGTH} characters`)
  .regex(/^[a-zA-Z\s]+$/, 'Name can only contain letters and spaces');

// --------------------------------------------
// GST Number Validation
// --------------------------------------------
export const gstinSchema = z
  .string()
  .length(15, 'GSTIN must be exactly 15 characters')
  .regex(
    /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/,
    'Invalid GSTIN format'
  );

// --------------------------------------------
// Location Validation
// --------------------------------------------
export const geoPointSchema = z.object({
  type: z.literal('Point'),
  coordinates: z.tuple([
    z.number().min(-180).max(180), // longitude
    z.number().min(-90).max(90),   // latitude
  ]),
});

export const locationInputSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  areaName: z.string().min(1).max(200).optional(),
});

// --------------------------------------------
// Seeker Profile Validation
// --------------------------------------------
export const seekerProfileSchema = z.object({
  fullName: nameSchema,
  location: locationInputSchema,
  expectedSalaryMin: z.number().min(0).optional().nullable(),
  expectedSalaryMax: z.number().min(0).optional().nullable(),
  totalExperienceMonths: z.number().min(0).default(0),
  availabilityStatus: z.nativeEnum(AvailabilityStatus).default(AvailabilityStatus.NOT_SURE),
});

export const seekerSkillSchema = z.object({
  skillIds: z.array(z.string().uuid()).min(1).max(15),
});

export const seekerExperienceSchema = z.object({
  designation: z.string().min(1).max(100),
  companyName: z.string().min(1).max(200),
  durationMonths: z.number().min(1).max(600),
  isCurrent: z.boolean().default(false),
});

export const seekerEducationSchema = z.object({
  degree: z.string().min(1).max(100),
  institution: z.string().max(200).optional().nullable(),
  year: z.number().min(1900).max(new Date().getFullYear()).optional().nullable(),
});

// --------------------------------------------
// Employer Profile Validation
// --------------------------------------------
export const employerProfileSchema = z.object({
  companyAlias: z.string().max(200).optional().nullable(),
  contactName: nameSchema,
  contactEmail: emailSchema,
});

export const employerLocationSchema = z.object({
  label: z.string().min(1).max(100),
  location: locationInputSchema,
  address: z.string().max(500).optional().nullable(),
});

// --------------------------------------------
// Job Validation
// --------------------------------------------
export const jobTitleSchema = z.string().min(3).max(200);

export const jobCategorySchema = z.string().uuid();

export const jobSkillsSchema = z.object({
  skillIds: z.array(z.string().uuid()).min(MIN_SKILLS_PER_JOB).max(MAX_SKILLS_PER_JOB),
});

export const salaryRangeSchema = z.object({
  min: z.number().min(MIN_SALARY).max(MAX_SALARY),
  max: z.number().min(MIN_SALARY).max(MAX_SALARY),
}).refine((data) => data.max >= data.min, {
  message: 'Maximum salary must be greater than or equal to minimum salary',
});

export const workingHoursSchema = z.object({
  start: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Invalid time format (HH:MM)'),
  end: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Invalid time format (HH:MM)'),
}).refine((data) => data.end > data.start, {
  message: 'End time must be after start time',
});

export const workingDaysSchema = z
  .array(z.number().min(1).max(7))
  .min(1, 'At least one working day required')
  .max(7);

export const jobNotesSchema = z
  .string()
  .max(MAX_ADDITIONAL_NOTES_LENGTH, `Notes cannot exceed ${MAX_ADDITIONAL_NOTES_LENGTH} characters`)
  .optional()
  .nullable();

export const createJobSchema = z.object({
  title: jobTitleSchema,
  categoryId: jobCategorySchema,
  skillIds: z.array(z.string().uuid()).min(MIN_SKILLS_PER_JOB).max(MAX_SKILLS_PER_JOB),
  salaryMin: z.number().min(MIN_SALARY).max(MAX_SALARY),
  salaryMax: z.number().min(MIN_SALARY).max(MAX_SALARY),
  experienceRequired: z.nativeEnum(ExperienceRequired),
  locationId: z.string().uuid(),
  workingHoursStart: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  workingHoursEnd: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  workingDays: workingDaysSchema,
  genderPreference: z.nativeEnum(GenderPreference).default(GenderPreference.ANY),
  notes: jobNotesSchema,
}).refine((data) => data.salaryMax >= data.salaryMin, {
  message: 'Maximum salary must be greater than or equal to minimum salary',
  path: ['salaryMax'],
});

// --------------------------------------------
// Application Validation
// --------------------------------------------
export const applyToJobSchema = z.object({
  jobId: z.string().uuid(),
});

// --------------------------------------------
// Credit/Payment Validation
// --------------------------------------------
export const creditPackIdSchema = z.string().uuid();

export const razorpayWebhookSchema = z.object({
  razorpay_order_id: z.string(),
  razorpay_payment_id: z.string(),
  razorpay_signature: z.string(),
});

// --------------------------------------------
// Report Validation
// --------------------------------------------
export const reportReasonSchema = z.string().min(1).max(100);

export const reportDetailsSchema = z.string().max(1000).optional().nullable();

export const createReportSchema = z.object({
  reportedType: z.enum(['job', 'seeker', 'employer']),
  reportedJobId: z.string().uuid().optional().nullable(),
  reportedUserId: z.string().uuid().optional().nullable(),
  reason: reportReasonSchema,
  details: reportDetailsSchema,
}).refine((data) => {
  if (data.reportedType === 'job' && !data.reportedJobId) {
    return false;
  }
  if ((data.reportedType === 'seeker' || data.reportedType === 'employer') && !data.reportedUserId) {
    return false;
  }
  return true;
}, {
  message: 'reportedJobId or reportedUserId required based on reportedType',
});

// --------------------------------------------
// Auth Validation
// --------------------------------------------
export const sendOtpSchema = z.object({
  phone: phoneSchema,
  accountType: z.nativeEnum(AccountType),
});

export const verifyOtpSchema = z.object({
  phone: phoneSchema,
  otp: z.string().length(6, 'OTP must be 6 digits'),
  accountType: z.nativeEnum(AccountType),
});

// --------------------------------------------
// Job Feed Filters Validation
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
// Export all schemas
// --------------------------------------------
export type PhoneInput = z.infer<typeof phoneSchema>;
export type SeekerProfileInput = z.infer<typeof seekerProfileSchema>;
export type SeekerSkillInput = z.infer<typeof seekerSkillSchema>;
export type SeekerExperienceInput = z.infer<typeof seekerExperienceSchema>;
export type SeekerEducationInput = z.infer<typeof seekerEducationSchema>;
export type EmployerProfileInput = z.infer<typeof employerProfileSchema>;
export type EmployerLocationInput = z.infer<typeof employerLocationSchema>;
export type CreateJobInput = z.infer<typeof createJobSchema>;
export type ApplyToJobInput = z.infer<typeof applyToJobSchema>;
export type CreateReportInput = z.infer<typeof createReportSchema>;
export type SendOtpInput = z.infer<typeof sendOtpSchema>;
export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;
export type JobFeedFiltersInput = z.infer<typeof jobFeedFiltersSchema>;
export type RazorpayWebhookInput = z.infer<typeof razorpayWebhookSchema>;