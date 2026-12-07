import { z } from "zod";

export const appointmentStatusSchema = z.enum([
  "pending",
  "confirmed",
  "completed",
  "cancelled",
  "no_show",
]);

export const updateAppointmentAdminSchema = z.object({
  status: appointmentStatusSchema.optional(),
  startsAtUtc: z.string().datetime().optional(),
  barberId: z.string().uuid().optional(),
  cancelReason: z.string().trim().max(300).optional(),
  confirmPoints: z.number().int().min(0).max(10_000).optional(),
});

export const walkInBookingSchema = z.object({
  serviceIds: z.array(z.string().uuid()).min(1, "Select at least one service"),
  barberId: z.string().uuid().nullable(),
  startsAtUtc: z.string().datetime(),
  customerId: z.string().uuid().nullable().optional(),
  guestName: z.string().trim().min(2, "Client name is required").max(80),
  guestEmail: z.string().trim().email("Valid email required"),
  guestPhone: z.string().trim().max(20).optional(),
  source: z.enum(["walk_in", "phone"]).default("walk_in"),
  notes: z.string().trim().max(400).optional(),
});

export const customerNoteSchema = z.object({
  note: z.string().trim().min(2, "Note cannot be empty").max(1000),
});

export const serviceUpsertSchema = z.object({
  id: z.string().uuid().optional(),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/, "Use lowercase letters, numbers, and hyphens"),
  name: z.string().trim().min(2).max(80),
  category: z.string().trim().min(2).max(40),
  description: z.string().trim().max(300).default(""),
  duration_min: z.number().int().min(5).max(360),
  price_inr: z.number().int().min(0).max(50_000),
  points_earned: z.number().int().min(0).max(5_000),
  is_active: z.boolean().default(true),
});

export const barberUpsertSchema = z.object({
  id: z.string().uuid().optional(),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/),
  name: z.string().trim().min(2).max(80),
  title: z.string().trim().min(2).max(80),
  bio: z.string().trim().max(500).default(""),
  specialties: z.array(z.string().trim().min(1)).default([]),
  is_active: z.boolean().default(true),
});

export const timeOffCreateSchema = z.object({
  barberId: z.string().uuid().nullable(),
  startsAtUtc: z.string().datetime(),
  endsAtUtc: z.string().datetime(),
  reason: z.string().trim().min(2).max(200),
});

export const shopSettingsUpdateSchema = z.object({
  auto_award_points: z.boolean(),
  walk_in_wait_enabled: z.boolean(),
  walk_in_wait_minutes: z.number().int().min(0).max(180),
  min_notice_min: z.number().int().min(0).max(1440),
  cancel_cutoff_min: z.number().int().min(0).max(1440),
});

/**
 * Resolves whether points should be auto-awarded or held for owner confirmation.
 * Per approved configuration, auto_award_points defaults to false.
 */
export function resolvePointsAwardOnComplete(params: {
  autoAwardPoints: boolean;
  hasCustomerAccount: boolean;
  pointsSuggested: number;
  explicitOwnerPoints?: number;
}): { awardNow: boolean; pointsToAward: number } {
  if (!params.hasCustomerAccount) {
    return { awardNow: false, pointsToAward: 0 };
  }
  if (typeof params.explicitOwnerPoints === "number") {
    return { awardNow: true, pointsToAward: Math.max(0, params.explicitOwnerPoints) };
  }
  if (params.autoAwardPoints) {
    return { awardNow: true, pointsToAward: Math.max(0, params.pointsSuggested) };
  }
  return { awardNow: false, pointsToAward: 0 };
}
