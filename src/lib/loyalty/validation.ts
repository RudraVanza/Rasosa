import { z } from "zod";
import { utcToZonedParts } from "@/lib/booking/timezone";

export const rewardUpsertSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(2).max(80),
  description: z.string().trim().max(300).default(""),
  points_cost: z.number().int().min(1).max(100_000),
  reward_type: z.enum(["free_service", "percent_off", "flat_off"]),
  value: z.number().int().min(0).max(50_000),
  is_active: z.boolean().default(true),
});

export const manualPointsAdjustSchema = z.object({
  customerId: z.string().uuid(),
  points: z.number().int().refine((n) => n !== 0, "Points cannot be zero"),
  reason: z.string().trim().min(3, "Reason is required").max(200),
});

export const redemptionActionSchema = z.object({
  redemptionId: z.string().uuid().optional(),
  code: z.string().trim().min(4).max(24).optional(),
  status: z.enum(["approved", "redeemed", "cancelled"]),
});

/**
 * Checks whether a YYYY-MM-DD birthday matches today's month & day in the shop timezone.
 */
export function isBirthdayTodayInZone(
  birthdayStr: string | null | undefined,
  now: Date,
  timezone: string
): boolean {
  if (!birthdayStr) return false;
  const parts = birthdayStr.split("-").map(Number);
  if (parts.length !== 3) return false;
  const [, bMonth, bDay] = parts;
  const zoned = utcToZonedParts(now, timezone);
  return zoned.month === bMonth && zoned.day === bDay;
}
