import type { Metadata } from "next";
import { GallerySection } from "@/components/sections/GallerySection";
import { BookingCtaBanner } from "@/components/sections/BookingCtaBanner";

export const metadata: Metadata = {
  title: "Gallery",
  description:
    "Inspect before-and-after haircuts, beard sculpts, and groom transformations at Royal Cut Barbers.",
};

export default function GalleryPage() {
  return (
    <main>
      <section className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[var(--accent-gold)]">
            Studio Lookbook
          </p>
          <h1 className="font-display mt-3 text-4xl font-bold sm:text-6xl">
            Before &amp; After Gallery
          </h1>
          <p className="mt-4 max-w-2xl text-base text-[var(--text-secondary)]">
            Filter by style or open any transformation in the lightbox to compare before and after with our interactive slider.
          </p>
        </div>
      </section>
      <GallerySection />
      <BookingCtaBanner />
    </main>
  );
}
