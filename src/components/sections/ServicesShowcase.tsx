"use client";

import Link from "next/link";
import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowUpRight, Clock, Sparkles } from "lucide-react";
import { PUBLIC_SERVICES } from "@/data/public-catalog";
import { MOTION_DURATION, MOTION_EASING, MOTION_SPRING } from "@/config/motion";
import { formatCurrency, cn } from "@/lib/utils";
import { SectionHeading } from "@/components/ui/SectionHeading";

const CATEGORIES = ["All", "Hair", "Beard", "Grooming", "Packages"] as const;

export function ServicesShowcase({ limit }: { limit?: number }) {
  const [activeCategory, setActiveCategory] =
    useState<(typeof CATEGORIES)[number]>("All");

  const filtered = PUBLIC_SERVICES.filter(
    (s) => activeCategory === "All" || s.category === activeCategory
  );
  const items = limit ? filtered.slice(0, limit) : filtered;

  return (
    <section className="border-b border-[var(--border-subtle)] py-20 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <SectionHeading
            eyebrow="Menu & Pricing"
            title="Precision Grooming Rituals"
            description="Transparent INR pricing, zero hidden fees, and Royal Loyalty points with every completed visit."
          />

          <div
            role="tablist"
            aria-label="Filter services by category"
            className="flex flex-wrap gap-2"
          >
            {CATEGORIES.map((category) => {
              const selected = activeCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveCategory(category)}
                  className={cn(
                    "relative rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-wider transition-colors",
                    selected
                      ? "bg-[var(--accent-gold)] text-[var(--accent-contrast)]"
                      : "border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-gold)] hover:text-[var(--text-primary)]"
                  )}
                >
                  {category}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((service, index) => (
            <motion.article
              key={service.slug}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{
                duration: MOTION_DURATION.base,
                delay: (index % 4) * 0.06,
                ease: MOTION_EASING.luxury,
              }}
              whileHover={{ y: -6 }}
              className="group relative flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6 transition-colors hover:border-[var(--border-gold)]"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <span className="rounded-full bg-[var(--bg-card)] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-gold)]">
                    {service.category}
                  </span>
                  <motion.span
                    whileHover={{ scale: 1.06 }}
                    transition={MOTION_SPRING.tactile}
                    className="font-display text-2xl font-bold text-[var(--accent-gold)]"
                  >
                    {formatCurrency(service.priceInr)}
                  </motion.span>
                </div>

                <h3 className="font-display relative mt-5 inline-block text-2xl font-semibold text-[var(--text-primary)]">
                  {service.name}
                  <span className="block h-[1.5px] w-full origin-left scale-x-0 bg-[var(--accent-gold)] transition-transform duration-300 group-hover:scale-x-100" />
                </h3>

                <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {service.description}
                </p>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-[var(--border-subtle)] pt-4">
                <div className="flex items-center gap-3 text-xs text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-[var(--accent-gold)]" />
                    {service.durationMin}m
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Sparkles className="h-3.5 w-3.5 text-[var(--accent-gold)]" />
                    +{service.pointsEarned} pts
                  </span>
                </div>

                <Link
                  href={`/book?service=${service.slug}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-[var(--accent-gold)] transition-transform group-hover:translate-x-0.5"
                >
                  Book
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </motion.article>
          ))}
        </div>

        {limit && (
          <div className="mt-10 text-center">
            <Link
              href="/services"
              className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-gold)] hover:underline"
            >
              View All {PUBLIC_SERVICES.length} Services &amp; Pricing →
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
