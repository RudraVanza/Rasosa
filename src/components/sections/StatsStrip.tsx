"use client";

import { SHOP_STATS } from "@/data/public-catalog";
import { AnimatedCounter } from "@/components/motion/AnimatedCounter";
import { ScrollReveal } from "@/components/motion/ScrollReveal";

export function StatsStrip() {
  return (
    <section
      aria-label="Shop highlights"
      className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
    >
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-8 px-4 py-12 sm:px-6 md:grid-cols-4 lg:px-8">
        {SHOP_STATS.map((stat, idx) => (
          <ScrollReveal key={stat.label} delay={idx * 0.06} className="text-center">
            <p className="font-display text-4xl font-bold text-[var(--accent-gold)] sm:text-5xl">
              <AnimatedCounter
                value={stat.value}
                suffix={stat.suffix}
                decimals={"decimals" in stat ? stat.decimals : 0}
              />
            </p>
            <p className="mt-2 text-xs font-medium uppercase tracking-[0.18em] text-[var(--text-secondary)]">
              {stat.label}
            </p>
          </ScrollReveal>
        ))}
      </div>
    </section>
  );
}
