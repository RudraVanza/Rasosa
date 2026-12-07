import { describe, expect, it } from "vitest";
import { hasRequiredRole, isPhoneOtpConfigured } from "@/lib/auth/session";
import { checkRateLimit } from "@/lib/security/rate-limit";
import {
  deleteAccountSchema,
  profileUpdateSchema,
  resetPasswordSchema,
  signupSchema,
} from "@/lib/validation/auth";

describe("Phase 3: Role Access & Auth Defaults", () => {
  it("keeps phone OTP disabled by default when no SMS provider is configured", () => {
    expect(isPhoneOtpConfigured()).toBe(false);
  });

  it("enforces role checks cleanly", () => {
    expect(hasRequiredRole("customer", ["owner"])).toBe(false);
    expect(hasRequiredRole("customer", ["barber", "owner"])).toBe(false);
    expect(hasRequiredRole("barber", ["barber", "owner"])).toBe(true);
    expect(hasRequiredRole("barber", ["owner"])).toBe(false);
    expect(hasRequiredRole("owner", ["owner"])).toBe(true);
    expect(hasRequiredRole(null, ["customer"])).toBe(false);
  });
});

describe("Phase 3: Rate Limiter & Auth Validation", () => {
  it("blocks requests exceeding the sliding window limit", () => {
    const key = `test-bucket-${Date.now()}`;
    expect(checkRateLimit(key, 2, 10_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 10_000).allowed).toBe(true);
    const blocked = checkRateLimit(key, 2, 10_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThanOrEqual(1);
  });

  it("validates signup, password reset matching, profile update, and DELETE confirmation", () => {
    expect(
      signupSchema.safeParse({
        fullName: "Rohan Verma",
        email: "rohan@example.com",
        password: "strongpassword123",
      }).success
    ).toBe(true);

    expect(
      resetPasswordSchema.safeParse({
        password: "password123",
        confirmPassword: "password456",
      }).success
    ).toBe(false);

    expect(
      profileUpdateSchema.safeParse({
        fullName: "Rohan Verma",
        phone: "+91 98765 43210",
        birthday: "1995-08-14",
        notificationPrefs: {
          email: true,
          whatsapp: false,
          push: true,
          in_app: true,
        },
      }).success
    ).toBe(true);

    expect(deleteAccountSchema.safeParse({ confirmation: "delete" }).success).toBe(false);
    expect(deleteAccountSchema.safeParse({ confirmation: "DELETE" }).success).toBe(true);
  });
});
