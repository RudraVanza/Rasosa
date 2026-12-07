import type { Metadata } from "next";
import { ShieldCheck, Sparkles, Clock } from "lucide-react";
import { SHOP_CONFIG } from "@/config/shop";
import { StatsStrip } from "@/components/sections/StatsStrip";
import { CraftSection } from "@/components/sections/CraftSection";
import { ScrollReveal } from "@/components/motion/ScrollReveal";
import { BookingCtaBanner } from "@/components/sections/BookingCtaBanner";

export const metadata: Metadata = {
  title: "About Us",
  description:
    "Discover the story, hygiene standards, and craft philosophy behind Royal Cut Barbers.",
};

const PILLARS = [
  {
    icon: ShieldCheck,
    title: "Hospital-Grade Hygiene",
    description:
      "Every steel shear, clipper guard, and comb goes through barbicide + UV sterilization between clients, with fresh single-use blades for every straight-razor shave.",
  },
  {
    icon: Clock,
    title: "Zero-Rush Precision",
    description:
      "Our 15-minute slot architecture and dedicated daily lunch break mean your barber is never rushing through your session.",
  },
  {
    icon: Sparkles,
    title: "Botanical Grooming",
    description:
      "We stock ammonia-free hair colors, activated charcoal cleansers, warm herbal scalp oils, and matte clays tuned for Indian climate.",
  },
];

export default function AboutPage() {
  return (
    <main>
      <section className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[var(--accent-gold)]">
            Our Heritage
          </p>
          <h1 className="font-display mt-3 max-w-3xl text-4xl font-bold sm:text-6xl">
            Where Classic Barbering Meets Modern Tailoring
          </h1>
          <p className="mt-6 max-w-2xl text-base leading-relaxed text-[var(--text-secondary)]">
            Founded in Ahmedabad, {SHOP_CONFIG.name} was built around a simple conviction:
            a great haircut isn&apos;t just about how you look stepping out of the chair—it&apos;s about how effortlessly your hair settles two weeks later.
          </p>
        </div>
      </section>

      <StatsStrip />

      <section className="border-b border-[var(--border-subtle)] py-20">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 md:grid-cols-3 lg:px-8">
          {PILLARS.map((pillar, idx) => {
            const Icon = pillar.icon;
            return (
              <ScrollReveal
                key={pillar.title}
                delay={idx * 0.08}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-7"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-gold)] text-[var(--accent-gold)]">
                  <Icon className="h-5 w-5" />
                </span>
                <h2 className="font-display mt-5 text-2xl font-semibold text-[var(--text-primary)]">
                  {pillar.title}
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {pillar.description}
                </p>
              </ScrollReveal>
            );
          })}
        </div>
      </section>

      <CraftSection />
      <BookingCtaBanner />
    </main>
  );
}
