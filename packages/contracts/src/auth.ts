// ============================================
// Worknrby Auth API Contracts
// ============================================

import { z } from 'zod';
import { AccountType } from '@worknrby/shared';

// --------------------------------------------
// Send OTP Request/Response
// --------------------------------------------
export const sendOtpRequestSchema = z.object({
  phone: z.string().regex(/^[6-9]\d{9}$/, 'Invalid Indian mobile number'),
  accountType: z.nativeEnum(AccountType),
});

export const sendOtpResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  otpSent: z.boolean(),
  resendAfterSeconds: z.number().optional(),
});

// --------------------------------------------
// Verify OTP Request/Response
// --------------------------------------------
export const verifyOtpRequestSchema = z.object({
  phone: z.string().regex(/^[6-9]\d{9}$/, 'Invalid Indian mobile number'),
  otp: z.string().length(6, 'OTP must be 6 digits'),
  accountType: z.nativeEnum(AccountType),
});

export const verifyOtpResponseSchema = z.object({
  success: z.boolean(),
  isNewUser: z.boolean(),
  tokens: z.object({
    accessToken: z.string(),
    refreshToken: z.string(),
    expiresIn: z.number(),
  }).optional(),
  user: z.object({
    id: z.string(),
    phone: z.string(),
    accountType: z.nativeEnum(AccountType),
    phoneVerified: z.boolean(),
  }).optional(),
  requiresOnboarding: z.boolean().optional(),
});

// --------------------------------------------
// Refresh Token Request/Response
// --------------------------------------------
export const refreshTokenRequestSchema = z.object({
  refreshToken: z.string(),
});

export const refreshTokenResponseSchema = z.object({
  success: z.boolean(),
  tokens: z.object({
    accessToken: z.string(),
    refreshToken: z.string(),
    expiresIn: z.number(),
  }),
});

// --------------------------------------------
// Logout Response
// --------------------------------------------
export const logoutResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
});

// --------------------------------------------
// Type Exports
// --------------------------------------------
export type SendOtpRequest = z.infer<typeof sendOtpRequestSchema>;
export type SendOtpResponse = z.infer<typeof sendOtpResponseSchema>;
export type VerifyOtpRequest = z.infer<typeof verifyOtpRequestSchema>;
export type VerifyOtpResponse = z.infer<typeof verifyOtpResponseSchema>;
export type RefreshTokenRequest = z.infer<typeof refreshTokenRequestSchema>;
export type RefreshTokenResponse = z.infer<typeof refreshTokenResponseSchema>;
export type LogoutResponse = z.infer<typeof logoutResponseSchema>;