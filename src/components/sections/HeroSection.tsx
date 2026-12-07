"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowRight, Clock, Sparkles } from "lucide-react";
import { SHOP_CONFIG } from "@/config/shop";
import { MOTION_DURATION, MOTION_EASING } from "@/config/motion";
import { MagneticButton } from "@/components/motion/MagneticButton";
import { ActionButton } from "@/components/ui/Button";

gsap.registerPlugin(ScrollTrigger);

export function HeroSection() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (reduceMotion || !sectionRef.current || !backdropRef.current) return;

    const ctx = gsap.context(() => {
      gsap.to(backdropRef.current, {
        yPercent: 18,
        ease: "none",
        scrollTrigger: {
          trigger: sectionRef.current,
          start: "top top",
          end: "bottom top",
          scrub: true,
        },
      });
    }, sectionRef);

    return () => ctx.revert();
  }, [reduceMotion]);

  const headlineLines = ["Sharp Cuts.", "Sharper Style."];

  return (
    <section
      ref={sectionRef}
      className="relative -mt-20 flex min-h-[94vh] items-center overflow-hidden border-b border-[var(--border-subtle)] pt-24"
    >
      {/* Parallax luxury AI photography + dark scrim + studio grain backdrop */}
      <div
        ref={backdropRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
      >
        <Image
          src="/images/hero-barber.jpg"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover object-center opacity-25"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[var(--bg-primary)] via-[var(--bg-primary)]/90 to-[var(--bg-primary)]/60" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(200,155,84,0.22),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(176,116,67,0.16),transparent_60%)]" />
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              "radial-gradient(var(--text-primary) 0.75px, transparent 0.75px)",
            backgroundSize: "18px 18px",
          }}
        />
      </div>

      <div className="mx-auto grid w-full max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:px-8">
        <div className="lg:col-span-7">
          {SHOP_CONFIG.walkInWaitIndicatorEnabled && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: MOTION_DURATION.fast, ease: MOTION_EASING.luxury }}
              className="mb-6 inline-flex items-center gap-2.5 rounded-full border border-[var(--border-gold)] bg-[var(--bg-elevated)]/90 px-4 py-1.5 text-xs font-medium text-[var(--text-secondary)]"
            >
              <span className="h-2 w-2 rounded-full bg-[var(--status-success)]" />
              <span>Walk-in Wait Today: ~15 mins</span>
              <span className="text-[var(--text-muted)]">·</span>
              <span className="text-[var(--accent-gold)]">Chairs Open</span>
            </motion.div>
          )}

          <p className="text-xs font-semibold uppercase tracking-[0.32em] text-[var(--accent-gold)]">
            {SHOP_CONFIG.name} · Ahmedabad
          </p>

          <h1 className="font-display mt-4 text-5xl font-bold leading-[1.02] tracking-tight text-[var(--text-primary)] sm:text-7xl lg:text-8xl">
            {headlineLines.map((line, index) => (
              <span key={line} className="block overflow-hidden">
                <motion.span
                  initial={{ opacity: 0, y: reduceMotion ? 0 : "100%" }}
                  animate={{ opacity: 1, y: "0%" }}
                  transition={{
                    duration: MOTION_DURATION.hero,
                    delay: 0.12 + index * 0.14,
                    ease: MOTION_EASING.luxury,
                  }}
                  className={
                    index === 1
                      ? "block text-[var(--accent-gold)]"
                      : "block"
                  }
                >
                  {line}
                </motion.span>
              </span>
            ))}
          </h1>

          <motion.p
            initial={{ opacity: 0, y: reduceMotion ? 0 : 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: MOTION_DURATION.slow,
              delay: 0.36,
              ease: MOTION_EASING.luxury,
            }}
            className="mt-6 max-w-xl text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg"
          >
            Bespoke scissor tailoring, precision skin fades, eucalyptus hot-towel
            straight-razor shaves, and unhurried grooming rituals crafted by master barbers.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: reduceMotion ? 0 : 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: MOTION_DURATION.slow,
              delay: 0.48,
              ease: MOTION_EASING.luxury,
            }}
            className="mt-9 flex flex-wrap items-center gap-4"
          >
            <MagneticButton>
              <ActionButton href="/book" size="lg">
                Book Appointment
                <ArrowRight className="h-4 w-4" />
              </ActionButton>
            </MagneticButton>

            <ActionButton href="/services" variant="outline" size="lg">
              Explore Services
            </ActionButton>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.65, duration: MOTION_DURATION.base }}
            className="mt-10 flex flex-wrap items-center gap-6 text-xs text-[var(--text-muted)]"
          >
            <span className="inline-flex items-center gap-2">
              <Clock className="h-4 w-4 text-[var(--accent-gold)]" />
              Mon–Sat 10:00–21:00 · Sun 11:00–18:00
            </span>
            <span className="inline-flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[var(--accent-gold)]" />
              Pay at Shop · Earn Royal Points
            </span>
          </motion.div>
        </div>

        {/* Editorial animated scissors & straight-razor line-art showcase */}
        <motion.div
          initial={{ opacity: 0, scale: reduceMotion ? 1 : 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{
            duration: MOTION_DURATION.hero,
            delay: 0.25,
            ease: MOTION_EASING.luxury,
          }}
          className="relative mx-auto flex w-full max-w-md items-center justify-center lg:col-span-5"
        >
          <div className="relative aspect-[4/5] w-full overflow-hidden rounded-3xl border border-[var(--border-gold)] bg-gradient-to-b from-[var(--bg-card)] to-[var(--bg-primary)] p-8 shadow-2xl">
            <Image
              src="/images/hero-barber.jpg"
              alt="Royal Cut Barbers master craft in action"
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 448px"
              className="object-cover opacity-55"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0C] via-[#0B0B0C]/45 to-[#0B0B0C]/65" />
            <div className="relative z-10 flex h-full flex-col justify-between">
              <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.26em] text-[var(--accent-gold)]">
                <span>Master Grooming Studio</span>
                <span>Est. 2014</span>
              </div>

              {/* Animated crossed shears & straight razor line art */}
              <svg
                viewBox="0 0 260 260"
                className="mx-auto h-64 w-64 text-[var(--accent-gold)]"
                fill="none"
                aria-hidden="true"
              >
                <motion.circle
                  cx="130"
                  cy="130"
                  r="110"
                  stroke="currentColor"
                  strokeOpacity="0.22"
                  strokeWidth="1"
                  strokeDasharray="6 6"
                  animate={reduceMotion ? undefined : { rotate: 360 }}
                  transition={{ duration: 48, repeat: Infinity, ease: "linear" }}
                  style={{ originX: "130px", originY: "130px" }}
                />
                <motion.path
                  d="M72 64 L184 176 M184 64 L72 176"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  initial={{ opacity: 0, pathLength: 0 }}
                  animate={{ opacity: 1, pathLength: 1 }}
                  transition={{ duration: 1.1, delay: 0.3, ease: MOTION_EASING.luxury }}
                />
                <motion.circle
                  cx="68"
                  cy="192"
                  r="18"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.5, delay: 0.6 }}
                />
                <motion.circle
                  cx="192"
                  cy="192"
                  r="18"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.5, delay: 0.7 }}
                />
                <motion.path
                  d="M116 42 L144 42 L130 22 Z"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.8 }}
                />
              </svg>

              <div className="flex items-end justify-between border-t border-[var(--border-subtle)] pt-4">
                <div>
                  <p className="font-display text-2xl font-semibold text-[var(--text-primary)]">
                    8 Signature Rituals
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Starting at ₹150 · 15-min precision slots
                  </p>
                </div>
                <Link
                  href="/barbers"
                  className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-gold)] hover:underline"
                >
                  Meet Barbers →
                </Link>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
