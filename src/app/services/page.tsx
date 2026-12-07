import type { Metadata } from "next";
import { ServicesShowcase } from "@/components/sections/ServicesShowcase";
import { BookingCtaBanner } from "@/components/sections/BookingCtaBanner";

export const metadata: Metadata = {
  title: "Services & Prices",
  description:
    "Explore haircuts, beard sculpting, hot-towel shaves, facials, and groom packages at Royal Cut Barbers.",
};

export default function ServicesPage() {
  return (
    <main>
      <section className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[var(--accent-gold)]">
            Full Grooming Menu
          </p>
          <h1 className="font-display mt-3 text-4xl font-bold sm:text-6xl">
            Services &amp; Pricing
          </h1>
          <p className="mt-4 max-w-2xl text-base text-[var(--text-secondary)]">
            Combine multiple services in a single appointment—our slot engine automatically reserves the exact combined duration.
          </p>
        </div>
      </section>
      <ServicesShowcase />
      <BookingCtaBanner />
    </main>
  );
}
