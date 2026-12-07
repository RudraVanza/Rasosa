import type { Metadata } from "next";
import { Star } from "lucide-react";
import { PUBLIC_REVIEWS } from "@/data/public-catalog";
import { TestimonialsCarousel } from "@/components/sections/TestimonialsCarousel";
import { ScrollReveal } from "@/components/motion/ScrollReveal";
import { BookingCtaBanner } from "@/components/sections/BookingCtaBanner";

export const metadata: Metadata = {
  title: "Client Reviews",
  description:
    "Read verified 5-star reviews and client experiences at Royal Cut Barbers.",
};

export default function ReviewsPage() {
  return (
    <main>
      <section className="border-b border-[var(--border-subtle)] bg-[var(--bg-primary)] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[var(--accent-gold)]">
            Verified Feedback
          </p>
          <h1 className="font-display mt-3 text-4xl font-bold sm:text-6xl">
            Client Reviews
          </h1>
          <p className="mt-4 max-w-2xl text-base text-[var(--text-secondary)]">
            Rated 4.9★ across 330+ completed grooming sessions.
          </p>
        </div>
      </section>

      <TestimonialsCarousel />

      <section className="py-16">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-3 lg:px-8">
          {PUBLIC_REVIEWS.map((review, index) => (
            <ScrollReveal
              key={review.id}
              delay={index * 0.06}
              className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6"
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex gap-1 text-[var(--accent-gold)]">
                    {Array.from({ length: review.rating }).map((_, idx) => (
                      <Star key={idx} className="h-3.5 w-3.5 fill-current" />
                    ))}
                  </div>
                  <span className="text-xs text-[var(--text-muted)]">
                    {review.dateLabel}
                  </span>
                </div>
                <p className="mt-4 text-sm leading-relaxed text-[var(--text-secondary)]">
                  &ldquo;{review.comment}&rdquo;
                </p>
              </div>
              <div className="mt-6 border-t border-[var(--border-subtle)] pt-4 text-xs">
                <p className="font-semibold text-[var(--text-primary)]">
                  {review.authorName}
                </p>
                <p className="text-[var(--accent-gold)]">
                  {review.serviceName} · {review.barberName}
                </p>
              </div>
            </ScrollReveal>
          ))}
        </div>
      </section>

      <BookingCtaBanner />
    </main>
  );
}
