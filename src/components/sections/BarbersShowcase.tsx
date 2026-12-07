"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { motion } from "framer-motion";
import { Star, ArrowRight } from "lucide-react";
import { PUBLIC_BARBERS } from "@/data/public-catalog";
import { MOTION_DURATION, MOTION_EASING } from "@/config/motion";
import { SectionHeading } from "@/components/ui/SectionHeading";

export function BarbersShowcase() {
  const [revealedSlug, setRevealedSlug] = useState<string | null>(null);

  return (
    <section className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] py-20 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="Master Barbers"
          title="Hands Trained in Precision"
          description="Choose your preferred specialist or select 'Any Available Barber' when booking for the earliest open chair."
        />

        <div className="mt-12 grid gap-8 md:grid-cols-3">
          {PUBLIC_BARBERS.map((barber, index) => {
            const isRevealed = revealedSlug === barber.slug;

            return (
              <motion.article
                key={barber.slug}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{
                  duration: MOTION_DURATION.base,
                  delay: index * 0.08,
                  ease: MOTION_EASING.luxury,
                }}
                onClick={() =>
                  setRevealedSlug((prev) => (prev === barber.slug ? null : barber.slug))
                }
                className="group relative overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] transition-colors hover:border-[var(--border-gold)]"
              >
                <div className="relative aspect-[4/5] w-full overflow-hidden">
                  <Image
                    src={barber.photoUrl}
                    alt={`${barber.name} — ${barber.title}`}
                    width={400}
                    height={500}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />

                  <div className="absolute right-4 top-4 flex items-center gap-1 rounded-full border border-[var(--border-gold)] bg-[var(--bg-primary)]/90 px-3 py-1 text-xs font-semibold text-[var(--accent-gold)] backdrop-blur-sm">
                    <Star className="h-3.5 w-3.5 fill-current" />
                    <span>{barber.rating.toFixed(1)}</span>
                    <span className="text-[var(--text-muted)]">
                      ({barber.reviewCount})
                    </span>
                  </div>

                  {/* Bio overlay revealed smoothly via transform + opacity on hover or tap */}
                  <div
                    className={`absolute inset-x-0 bottom-0 flex flex-col justify-end bg-gradient-to-t from-black/95 via-black/80 to-transparent p-6 transition-all duration-300 ${
                      isRevealed
                        ? "translate-y-0 opacity-100"
                        : "translate-y-4 opacity-0 group-hover:translate-y-0 group-hover:opacity-100"
                    }`}
                  >
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-gold)]">
                      {barber.experienceYears}+ Years Experience
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-[#F5F2EB]">
                      {barber.bio}
                    </p>
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {barber.specialties.map((spec) => (
                        <span
                          key={spec}
                          className="rounded-full border border-[var(--border-gold)] bg-black/60 px-2.5 py-0.5 text-[11px] text-[#F5F2EB]"
                        >
                          {spec}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between p-6">
                  <div>
                    <h3 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
                      {barber.name}
                    </h3>
                    <p className="text-xs uppercase tracking-[0.18em] text-[var(--accent-gold)]">
                      {barber.title}
                    </p>
                  </div>

                  <Link
                    href={`/book?barber=${barber.slug}`}
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-gold)] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[var(--accent-gold)] transition-colors hover:bg-[var(--accent-gold)] hover:text-[var(--accent-contrast)]"
                  >
                    Book
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
