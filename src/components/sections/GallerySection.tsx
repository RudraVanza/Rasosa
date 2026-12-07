"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Expand, X } from "lucide-react";
import { GALLERY_PAIRS } from "@/data/public-catalog";
import { MOTION_DURATION, MOTION_EASING } from "@/config/motion";
import { BeforeAfterSlider } from "@/components/sections/BeforeAfterSlider";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { cn } from "@/lib/utils";

const GALLERY_FILTERS = ["All", "Haircut", "Beard", "Grooming"] as const;

export function GallerySection({ compact = false }: { compact?: boolean }) {
  const [filter, setFilter] = useState<(typeof GALLERY_FILTERS)[number]>("All");
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const items = GALLERY_PAIRS.filter(
    (item) => filter === "All" || item.category === filter
  );
  const featured = GALLERY_PAIRS[0];

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxIndex(null);
      if (e.key === "ArrowRight")
        setLightboxIndex((i) => (i === null ? null : (i + 1) % items.length));
      if (e.key === "ArrowLeft")
        setLightboxIndex((i) =>
          i === null ? null : (i - 1 + items.length) % items.length
        );
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxIndex, items.length]);

  const activeItem =
    lightboxIndex !== null ? items[lightboxIndex] ?? null : null;

  return (
    <section className="border-b border-[var(--border-subtle)] py-20 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <SectionHeading
            eyebrow="Transformations"
            title="Before & After Showcase"
            description="Drag the reveal handle to inspect fade gradients, beard geometry, and clean straight-razor finishes."
          />

          {!compact && (
            <div className="flex flex-wrap gap-2">
              {GALLERY_FILTERS.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setFilter(cat);
                    setLightboxIndex(null);
                  }}
                  className={cn(
                    "rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-wider transition-colors",
                    filter === cat
                      ? "bg-[var(--accent-gold)] text-[var(--accent-contrast)]"
                      : "border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-gold)]"
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <BeforeAfterSlider
              title={featured.title}
              beforeUrl={featured.beforeUrl}
              afterUrl={featured.afterUrl}
              barberName={featured.barberName}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-6">
            {(compact ? items.slice(0, 4) : items).map((pair, idx) => (
              <motion.button
                key={pair.id}
                type="button"
                whileHover={{ y: -4 }}
                transition={{ duration: MOTION_DURATION.fast, ease: MOTION_EASING.luxury }}
                onClick={() => setLightboxIndex(idx)}
                className="group relative overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)]"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden">
                  <Image
                    src={pair.afterUrl}
                    alt={pair.title}
                    width={800}
                    height={600}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <span className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-[var(--accent-gold)] opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                    <Expand className="h-4 w-4" />
                  </span>
                </div>
                <div className="p-4">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-gold)]">
                    {pair.category} · {pair.barberName}
                  </p>
                  <p className="font-display mt-1 text-lg font-semibold text-[var(--text-primary)]">
                    {pair.title}
                  </p>
                </div>
              </motion.button>
            ))}
          </div>
        </div>
      </div>

      {/* Animated Lightbox */}
      <AnimatePresence>
        {activeItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: MOTION_DURATION.fast }}
            onClick={() => setLightboxIndex(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              transition={{ duration: MOTION_DURATION.fast, ease: MOTION_EASING.luxury }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-3xl rounded-3xl border border-[var(--border-gold)] bg-[var(--bg-primary)] p-5 shadow-2xl"
            >
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-[var(--accent-gold)]">
                    {activeItem.category} · Styled by {activeItem.barberName}
                  </p>
                  <h3 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
                    {activeItem.title}
                  </h3>
                </div>
                <button
                  type="button"
                  aria-label="Close lightbox"
                  onClick={() => setLightboxIndex(null)}
                  className="rounded-full border border-[var(--border-subtle)] p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <BeforeAfterSlider
                title={activeItem.title}
                beforeUrl={activeItem.beforeUrl}
                afterUrl={activeItem.afterUrl}
                barberName={activeItem.barberName}
              />

              <div className="mt-4 flex items-center justify-between">
                <p className="text-sm text-[var(--text-secondary)]">
                  {activeItem.description}
                </p>
                <div className="flex shrink-0 gap-2 pl-4">
                  <button
                    type="button"
                    aria-label="Previous transformation"
                    onClick={() =>
                      setLightboxIndex((i) =>
                        i === null ? 0 : (i - 1 + items.length) % items.length
                      )
                    }
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-gold)]"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next transformation"
                    onClick={() =>
                      setLightboxIndex((i) =>
                        i === null ? 0 : (i + 1) % items.length
                      )
                    }
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-gold)]"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
