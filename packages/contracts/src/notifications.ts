// ============================================
// Worknrby Notifications API Contracts
// ============================================

import { z } from 'zod';

// --------------------------------------------
// Mark Notification as Read
// --------------------------------------------
export const markNotificationReadSchema = z.object({
  notificationId: z.string().uuid(),
});

// --------------------------------------------
// Mark All Notifications as Read
// --------------------------------------------
export const markAllReadResponseSchema = z.object({
  success: z.boolean(),
  count: z.number(),
});

// --------------------------------------------
// Get Notifications Query
// --------------------------------------------
export const getNotificationsQuerySchema = z.object({
  page: z.number().min(1).default(1),
  limit: z.number().min(1).max(100).default(20),
  unreadOnly: z.boolean().optional(),
});

// --------------------------------------------
// Type Exports
// --------------------------------------------
export type MarkNotificationRead = z.infer<typeof markNotificationReadSchema>;
export type MarkAllReadResponse = z.infer<typeof markAllReadResponseSchema>;
export type GetNotificationsQuery = z.infer<typeof getNotificationsQuerySchema>;