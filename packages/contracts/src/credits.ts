// ============================================
// Worknrby Credits API Contracts
// ============================================

import { z } from 'zod';

// --------------------------------------------
// Credit Pack Purchase
// --------------------------------------------
export const purchaseCreditPackSchema = z.object({
  packId: z.enum(['basic', 'popular', 'growth', 'pro']),
});

// --------------------------------------------
// Razorpay Payment Verification
// --------------------------------------------
export const verifyPaymentSchema = z.object({
  razorpayOrderId: z.string(),
  razorpayPaymentId: z.string(),
  razorpaySignature: z.string(),
  packId: z.enum(['basic', 'popular', 'growth', 'pro']),
});

// --------------------------------------------
// Type Exports
// --------------------------------------------
export type PurchaseCreditPack = z.infer<typeof purchaseCreditPackSchema>;
export type VerifyPayment = z.infer<typeof verifyPaymentSchema>;