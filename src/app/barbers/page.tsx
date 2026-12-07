import type { Metadata } from "next";
import { BarbersShowcase } from "@/components/sections/BarbersShowcase";
import { CraftSection } from "@/components/sections/CraftSection";
import { BookingCtaBanner } from "@/components/sections/BookingCtaBanner";

export const metadata: Metadata = {
  title: "Barbers",
  description:
    "Meet Aman, Rohan, and Vikram—our master barbers specializing in fades, beard design, and classic grooming.",
};

export default function BarbersPage() {
  return (
    <main>
      <section className="border-b border-[var(--border-subtle)] bg-[var(--bg-primary)] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[var(--accent-gold)]">
            The Team
          </p>
          <h1 className="font-display mt-3 text-4xl font-bold sm:text-6xl">
            Meet Our Barbers
          </h1>
          <p className="mt-4 max-w-2xl text-base text-[var(--text-secondary)]">
            Hover or tap any portrait to inspect specialties, experience, and verified client ratings.
          </p>
        </div>
      </section>
      <BarbersShowcase />
      <CraftSection />
      <BookingCtaBanner />
    </main>
  );
}
