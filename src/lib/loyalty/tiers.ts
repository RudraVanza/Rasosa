import { SHOP_CONFIG, type LoyaltyTier } from "@/config/shop";

export interface LedgerEntry {
  points: number;
  expiresAt?: string | null;
}

/**
 * Computes current redeemable points balance from ledger entries,
 * ignoring expired positive entries and clamping at 0 defensively.
 */
export function calculatePointsBalance(
  entries: LedgerEntry[],
  now: Date = new Date()
): number {
  const total = entries.reduce((sum, entry) => {
    if (entry.expiresAt && new Date(entry.expiresAt).getTime() <= now.getTime()) {
      return sum;
    }
    return sum + entry.points;
  }, 0);
  return Math.max(0, total);
}

/**
 * Computes lifetime earned points (positive credits only) for tier status.
 */
export function calculateLifetimePoints(entries: LedgerEntry[]): number {
  return entries.reduce(
    (sum, entry) => (entry.points > 0 ? sum + entry.points : sum),
    0
  );
}

export function resolveLoyaltyTier(lifetimePoints: number): {
  tier: LoyaltyTier;
  nextTier: LoyaltyTier | null;
  pointsToNextTier: number;
  progressPercent: number;
} {
  const sorted = [...SHOP_CONFIG.loyalty.tiers].sort(
    (a, b) => a.minLifetimePoints - b.minLifetimePoints
  );

  let currentIndex = 0;
  for (let i = 0; i < sorted.length; i++) {
    if (lifetimePoints >= sorted[i].minLifetimePoints) {
      currentIndex = i;
    }
  }

  const current = sorted[currentIndex];
  const next = sorted[currentIndex + 1] ?? null;

  if (!next) {
    return {
      tier: current.tier,
      nextTier: null,
      pointsToNextTier: 0,
      progressPercent: 100,
    };
  }

  const span = next.minLifetimePoints - current.minLifetimePoints;
  const gained = lifetimePoints - current.minLifetimePoints;
  const progressPercent = Math.min(100, Math.max(0, Math.round((gained / span) * 100)));

  return {
    tier: current.tier,
    nextTier: next.tier,
    pointsToNextTier: Math.max(0, next.minLifetimePoints - lifetimePoints),
    progressPercent,
  };
}
