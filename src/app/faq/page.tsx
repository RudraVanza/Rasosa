import type { Metadata } from "next";
import { FaqAccordion } from "@/components/sections/FaqAccordion";
import { BookingCtaBanner } from "@/components/sections/BookingCtaBanner";

export const metadata: Metadata = {
  title: "FAQ",
  description:
    "Answers to common questions about appointments, cancellation cutoffs, loyalty points, and hygiene.",
};

export default function FaqPage() {
  return (
    <main>
      <section className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[var(--accent-gold)]">
            Policies &amp; Help
          </p>
          <h1 className="font-display mt-3 text-4xl font-bold sm:text-6xl">
            Frequently Asked Questions
          </h1>
          <p className="mt-4 text-base text-[var(--text-secondary)]">
            Everything you need to know before sitting down in the chair.
          </p>
        </div>
      </section>

      <section className="py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <FaqAccordion />
        </div>
      </section>

      <BookingCtaBanner />
    </main>
  );
}
