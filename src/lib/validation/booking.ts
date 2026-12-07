import { z } from "zod";

export const availabilityQuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format (YYYY-MM-DD)"),
  serviceIds: z.array(z.string().min(1)).min(1, "Select at least one service"),
  barberId: z.string().nullable().optional(),
});

export const guestOtpRequestSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  companyWebsite: z.string().max(0).optional(),
});

export const createBookingSchema = z.object({
  serviceIds: z.array(z.string().min(1)).min(1, "Select at least one service"),
  barberId: z.string().nullable(), // null = Any Available Barber
  startsAtUtc: z.string().datetime("Invalid start timestamp"),
  couponCode: z.string().trim().max(32).optional(),
  giftCardCode: z.string().trim().max(32).optional(),
  notes: z.string().trim().max(400).optional(),
  // Guest details (required when not signed in)
  guestName: z.string().trim().min(2).max(80).optional(),
  guestEmail: z.string().trim().email().optional(),
  guestPhone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s()]{7,18}$/)
    .optional()
    .or(z.literal("")),
  guestOtpCode: z.string().trim().length(6).optional(),
  guestChallengeToken: z.string().optional(),
  // Honeypot
  companyWebsite: z.string().max(0).optional(),
});

export const manageRescheduleSchema = z.object({
  startsAtUtc: z.string().datetime("Invalid start timestamp"),
});

export const manageCancelSchema = z.object({
  reason: z.string().trim().max(300).optional(),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
