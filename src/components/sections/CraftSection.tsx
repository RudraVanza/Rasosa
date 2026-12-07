"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { CRAFT_STEPS } from "@/data/public-catalog";
import { SectionHeading } from "@/components/ui/SectionHeading";

gsap.registerPlugin(ScrollTrigger);

export function CraftSection() {
  const wrapperRef = useRef<HTMLElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (reduceMotion || !wrapperRef.current || !trackRef.current) return;

    const mm = gsap.matchMedia();

    mm.add("(min-width: 1024px)", () => {
      const track = trackRef.current;
      const wrapper = wrapperRef.current;
      if (!track || !wrapper) return;

      const getScrollDistance = () =>
        Math.max(0, track.scrollWidth - wrapper.clientWidth + 96);

      gsap.to(track, {
        x: () => -getScrollDistance(),
        ease: "none",
        scrollTrigger: {
          trigger: wrapper,
          pin: true,
          scrub: 0.7,
          invalidateOnRefresh: true,
          end: () => `+=${getScrollDistance()}`,
        },
      });
    });

    return () => mm.revert();
  }, [reduceMotion]);

  return (
    <section
      ref={wrapperRef}
      className="overflow-hidden border-b border-[var(--border-subtle)] bg-[var(--bg-primary)] py-20 lg:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="Our Craft · How It Works"
          title="Four Steps to an Unmistakable Silhouette"
          description="Scroll through the Royal Cut ritual—engineered so every cut grows out cleanly and every shave feels restorative."
        />

        <div
          ref={trackRef}
          className="mt-12 grid gap-6 lg:flex lg:w-max lg:flex-nowrap"
        >
          {CRAFT_STEPS.map((step) => (
            <article
              key={step.number}
              className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-7 transition-colors hover:border-[var(--border-gold)] lg:w-[360px] lg:shrink-0"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-display text-4xl font-bold text-[var(--accent-gold)]">
                    {step.number}
                  </span>
                  <span className="rounded-full border border-[var(--border-gold)] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-gold)]">
                    {step.durationHint}
                  </span>
                </div>
                <h3 className="font-display mt-6 text-2xl font-semibold text-[var(--text-primary)]">
                  {step.title}
                </h3>
                <p className="mt-1 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--accent-gold)]">
                  {step.subtitle}
                </p>
                <p className="mt-4 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {step.description}
                </p>
              </div>
              <div className="mt-8 h-[1px] w-full bg-gradient-to-r from-[var(--accent-gold)]/50 to-transparent" />
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
