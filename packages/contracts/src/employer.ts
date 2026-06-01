// ============================================
// Worknrby Employer API Contracts
// ============================================

import { z } from 'zod';

// --------------------------------------------
// Create/Update Employer Profile
// --------------------------------------------
export const createEmployerProfileSchema = z.object({
  companyAlias: z.string().max(200).optional().nullable(),
  contactName: z.string().min(2).max(100),
  contactEmail: z.string().email().optional().nullable(),
});

export const updateEmployerProfileSchema = createEmployerProfileSchema.partial();

// --------------------------------------------
// GST Verification
// --------------------------------------------
export const verifyGstSchema = z.object({
  gstin: z.string().length(15, 'GSTIN must be exactly 15 characters'),
});

export const gstVerificationResponseSchema = z.object({
  gstin: z.string(),
  valid: z.boolean(),
  active: z.boolean(),
  legalName: z.string(),
  tradeName: z.string().nullable(),
  companyType: z.string().nullable(),
  registeredAddress: z.string().nullable(),
  provider: z.string(),
  verifiedAt: z.string(),
});

// --------------------------------------------
// Add GST Number
// --------------------------------------------
export const addGstSchema = z.object({
  gstin: z.string().length(15),
  isPrimary: z.boolean().default(false),
});

// --------------------------------------------
// Office Location
// --------------------------------------------
export const addEmployerLocationSchema = z.object({
  label: z.string().min(1).max(100),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  areaName: z.string().max(200).optional(),
  address: z.string().max(500).optional().nullable(),
  gstId: z.string().uuid(),
});

export const updateEmployerLocationSchema = addEmployerLocationSchema.partial();

// --------------------------------------------
// Type Exports
// --------------------------------------------
export type CreateEmployerProfile = z.infer<typeof createEmployerProfileSchema>;
export type UpdateEmployerProfile = z.infer<typeof updateEmployerProfileSchema>;
export type VerifyGst = z.infer<typeof verifyGstSchema>;
export type GstVerificationResponse = z.infer<typeof gstVerificationResponseSchema>;
export type AddGst = z.infer<typeof addGstSchema>;
export type AddEmployerLocation = z.infer<typeof addEmployerLocationSchema>;
export type UpdateEmployerLocation = z.infer<typeof updateEmployerLocationSchema>;
