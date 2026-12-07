"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Quote, Star } from "lucide-react";
import { PUBLIC_REVIEWS } from "@/data/public-catalog";
import { MOTION_DURATION, MOTION_EASING } from "@/config/motion";
import { SectionHeading } from "@/components/ui/SectionHeading";

export function TestimonialsCarousel() {
  const [index, setIndex] = useState(0);
  const total = PUBLIC_REVIEWS.length;

  const prev = () => setIndex((i) => (i - 1 + total) % total);
  const next = () => setIndex((i) => (i + 1) % total);

  return (
    <section className="overflow-hidden border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] py-20 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <SectionHeading
            eyebrow="Client Words"
            title="Trusted by Gentlemen Across Ahmedabad"
            description="Drag or cycle through verified reviews from recent visits."
          />

          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Previous review"
              onClick={prev}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-gold)] text-[var(--accent-gold)] transition-colors hover:bg-[var(--accent-gold)] hover:text-[var(--accent-contrast)]"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label="Next review"
              onClick={next}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-gold)] text-[var(--accent-gold)] transition-colors hover:bg-[var(--accent-gold)] hover:text-[var(--accent-contrast)]"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="mt-12 overflow-hidden">
          <motion.div
            drag="x"
            dragConstraints={{ left: -120, right: 120 }}
            dragElastic={0.2}
            onDragEnd={(_, info) => {
              if (info.offset.x < -50) next();
              if (info.offset.x > 50) prev();
            }}
            animate={{ x: `-${index * 100}%` }}
            transition={{ duration: MOTION_DURATION.base, ease: MOTION_EASING.luxury }}
            className="flex cursor-grab active:cursor-grabbing"
          >
            {PUBLIC_REVIEWS.map((review) => (
              <div key={review.id} className="w-full shrink-0 px-1">
                <article className="mx-auto max-w-3xl rounded-3xl border border-[var(--border-gold)] bg-[var(--bg-primary)] p-8 sm:p-10">
                  <div className="flex items-center justify-between">
                    <div className="flex gap-1 text-[var(--accent-gold)]">
                      {Array.from({ length: review.rating }).map((_, idx) => (
                        <Star key={idx} className="h-4 w-4 fill-current" />
                      ))}
                    </div>
                    <Quote className="h-6 w-6 text-[var(--accent-gold)]/40" />
                  </div>

                  <p className="font-display mt-6 text-2xl leading-snug text-[var(--text-primary)] sm:text-3xl">
                    &ldquo;{review.comment}&rdquo;
                  </p>

                  <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-5 text-xs">
                    <div>
                      <span className="font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                        {review.authorName}
                      </span>
                      <span className="mx-2 text-[var(--text-muted)]">·</span>
                      <span className="text-[var(--accent-gold)]">
                        {review.serviceName} with {review.barberName}
                      </span>
                    </div>
                    <span className="text-[var(--text-muted)]">{review.dateLabel}</span>
                  </div>
                </article>
              </div>
            ))}
          </motion.div>

          <div className="mt-6 flex justify-center gap-2">
            {PUBLIC_REVIEWS.map((rev, idx) => (
              <button
                key={rev.id}
                type="button"
                aria-label={`Show review ${idx + 1}`}
                onClick={() => setIndex(idx)}
                className={`h-2 rounded-full transition-all ${
                  idx === index
                    ? "w-8 bg-[var(--accent-gold)]"
                    : "w-2 bg-[var(--border-subtle)]"
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
