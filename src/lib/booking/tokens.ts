import crypto from "node:crypto";

function getSecret(): string {
  return (
    process.env.BOOKING_TOKEN_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "dev-only-royal-cut-secret-change-in-prod"
  );
}

export function generateManageToken(): {
  rawToken: string;
  tokenHash: string;
} {
  const rawToken = crypto.randomBytes(24).toString("base64url");
  return { rawToken, tokenHash: hashManageToken(rawToken) };
}

export function hashManageToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export interface GuestOtpChallenge {
  email: string;
  otpHash: string;
  expiresAt: number;
  signature: string;
}

function signChallengePayload(email: string, otpHash: string, expiresAt: number): string {
  return crypto
    .createHmac("sha256", getSecret())
    .update(`${email.toLowerCase()}|${otpHash}|${expiresAt}`)
    .digest("hex");
}

export function createGuestEmailOtpChallenge(
  email: string,
  ttlMs = 10 * 60_000,
  nowMs = Date.now()
): { otpCode: string; challengeToken: string } {
  const normalized = email.trim().toLowerCase();
  const otpCode = String(crypto.randomInt(100_000, 1_000_000));
  const otpHash = crypto
    .createHmac("sha256", getSecret())
    .update(`${normalized}:${otpCode}`)
    .digest("hex");
  const expiresAt = nowMs + ttlMs;
  const signature = signChallengePayload(normalized, otpHash, expiresAt);

  const challengeToken = Buffer.from(
    JSON.stringify({ email: normalized, otpHash, expiresAt, signature })
  ).toString("base64url");

  return { otpCode, challengeToken };
}

export function verifyGuestEmailOtpChallenge(
  email: string,
  otpCode: string,
  challengeToken: string,
  nowMs = Date.now()
): { valid: boolean; reason?: string } {
  try {
    const decoded = JSON.parse(
      Buffer.from(challengeToken, "base64url").toString("utf8")
    ) as GuestOtpChallenge;

    const normalized = email.trim().toLowerCase();
    if (decoded.email !== normalized) {
      return { valid: false, reason: "Email does not match OTP request." };
    }
    if (nowMs > decoded.expiresAt) {
      return { valid: false, reason: "Verification code expired. Request a new code." };
    }

    const expectedSig = signChallengePayload(
      decoded.email,
      decoded.otpHash,
      decoded.expiresAt
    );
    if (
      !crypto.timingSafeEqual(
        Buffer.from(expectedSig, "hex"),
        Buffer.from(decoded.signature, "hex")
      )
    ) {
      return { valid: false, reason: "Invalid verification token." };
    }

    const expectedOtpHash = crypto
      .createHmac("sha256", getSecret())
      .update(`${normalized}:${otpCode.trim()}`)
      .digest("hex");

    if (
      !crypto.timingSafeEqual(
        Buffer.from(expectedOtpHash, "hex"),
        Buffer.from(decoded.otpHash, "hex")
      )
    ) {
      return { valid: false, reason: "Incorrect verification code." };
    }

    return { valid: true };
  } catch {
    return { valid: false, reason: "Malformed verification token." };
  }
}

export function isWithinModificationCutoff(
  startsAtIso: string,
  cutoffMin: number,
  now: Date = new Date()
): boolean {
  const startMs = new Date(startsAtIso).getTime();
  return startMs - now.getTime() >= cutoffMin * 60_000;
}
