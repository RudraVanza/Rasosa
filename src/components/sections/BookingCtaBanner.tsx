"use client";

import { ArrowRight } from "lucide-react";
import { SHOP_CONFIG } from "@/config/shop";
import { ActionButton } from "@/components/ui/Button";
import { ScrollReveal } from "@/components/motion/ScrollReveal";

export function BookingCtaBanner() {
  return (
    <section className="py-20 lg:py-24">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <ScrollReveal className="rounded-3xl border border-[var(--border-gold)] bg-gradient-to-br from-[var(--bg-elevated)] via-[var(--bg-card)] to-[var(--bg-primary)] p-8 text-center shadow-2xl sm:p-14">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[var(--accent-gold)]">
            {SHOP_CONFIG.tagline}
          </p>
          <h2 className="font-display mt-4 text-4xl font-bold text-[var(--text-primary)] sm:text-5xl">
            Your Chair Is Ready
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
            Reserve your preferred barber in under 60 seconds, earn Royal Loyalty points, and pay seamlessly at the shop after your session.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-4">
            <ActionButton href="/book" size="lg">
              Reserve Your Slot
              <ArrowRight className="h-4 w-4" />
            </ActionButton>
            <ActionButton href="/contact" variant="outline" size="lg">
              Get Directions
            </ActionButton>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
