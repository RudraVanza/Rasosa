"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Award } from "lucide-react";
import { MOTION_DURATION, MOTION_EASING } from "@/config/motion";
import { resolveLoyaltyTier } from "@/lib/loyalty/tiers";
import type { LoyaltyTier } from "@/config/shop";

const TIER_STYLES: Record<
  LoyaltyTier,
  { badge: string; ringColor: string }
> = {
  Silver: {
    badge: "border-zinc-400/50 bg-zinc-400/10 text-zinc-200",
    ringColor: "#a1a1aa",
  },
  Gold: {
    badge: "border-[var(--border-gold)] bg-[var(--accent-gold)]/15 text-[var(--accent-gold)]",
    ringColor: "#c89b54",
  },
  Platinum: {
    badge: "border-amber-200/70 bg-amber-100/15 text-amber-100",
    ringColor: "#fde68a",
  },
};

export function LoyaltyProgressRing({
  pointsBalance,
  lifetimePoints,
}: {
  pointsBalance: number;
  lifetimePoints: number;
}) {
  const reduceMotion = useReducedMotion();
  const tierInfo = resolveLoyaltyTier(lifetimePoints);
  const style = TIER_STYLES[tierInfo.tier];

  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const dashOffset =
    circumference - (tierInfo.progressPercent / 100) * circumference;

  return (
    <div className="flex flex-wrap items-center gap-6">
      <div className="relative flex h-32 w-32 items-center justify-center">
        <svg className="h-32 w-32 -rotate-90" viewBox="0 0 124 124">
          <circle
            cx="62"
            cy="62"
            r={radius}
            fill="none"
            stroke="var(--border-subtle)"
            strokeWidth="8"
          />
          <motion.circle
            cx="62"
            cy="62"
            r={radius}
            fill="none"
            stroke={style.ringColor}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{
              strokeDashoffset: reduceMotion ? dashOffset : circumference,
            }}
            animate={{ strokeDashoffset: dashOffset }}
            transition={{ duration: 0.9, ease: MOTION_EASING.luxury }}
          />
        </svg>
        <div className="absolute text-center">
          <p className="font-display text-2xl font-bold text-[var(--text-primary)]">
            {pointsBalance}
          </p>
          <p className="text-[10px] uppercase tracking-widest text-[var(--text-muted)]">
            Points
          </p>
        </div>
      </div>

      <div>
        <motion.span
          initial={{ opacity: 0, scale: reduceMotion ? 1 : 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: MOTION_DURATION.fast, ease: MOTION_EASING.luxury }}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs font-semibold uppercase tracking-widest ${style.badge}`}
        >
          <Award className="h-3.5 w-3.5" />
          {tierInfo.tier} Member
        </motion.span>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          {tierInfo.nextTier
            ? `${tierInfo.pointsToNextTier} lifetime pts to ${tierInfo.nextTier}`
            : "Top Platinum status unlocked"}
        </p>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Lifetime earned: {lifetimePoints} pts
        </p>
      </div>
    </div>
  );
}
