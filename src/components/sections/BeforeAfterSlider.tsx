"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { MoveHorizontal } from "lucide-react";

interface BeforeAfterSliderProps {
  title: string;
  beforeUrl: string;
  afterUrl: string;
  barberName: string;
}

export function BeforeAfterSlider({
  title,
  beforeUrl,
  afterUrl,
  barberName,
}: BeforeAfterSliderProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [percent, setPercent] = useState(50);

  const updateFromClientX = (clientX: number) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const raw = ((clientX - rect.left) / rect.width) * 100;
    setPercent(Math.min(95, Math.max(5, Math.round(raw))));
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-elevated)]">
      <div
        ref={containerRef}
        role="slider"
        tabIndex={0}
        aria-label={`Before and after comparison for ${title}`}
        aria-valuemin={5}
        aria-valuemax={95}
        aria-valuenow={percent}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          updateFromClientX(e.clientX);
        }}
        onPointerMove={(e) => {
          if (e.buttons === 1 || e.pointerType === "touch") {
            updateFromClientX(e.clientX);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") {
            e.preventDefault();
            setPercent((p) => Math.max(5, p - 5));
          } else if (e.key === "ArrowRight") {
            e.preventDefault();
            setPercent((p) => Math.min(95, p + 5));
          }
        }}
        className="relative aspect-[4/3] w-full cursor-ew-resize select-none overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)]"
      >
        {/* After layer (base) */}
        <Image
          src={afterUrl}
          alt={`${title} after grooming`}
          width={800}
          height={600}
          className="h-full w-full object-cover"
          draggable={false}
        />

        {/* Before layer (clipped) */}
        <div
          style={{ clipPath: `inset(0 ${100 - percent}% 0 0)` }}
          className="absolute inset-0"
        >
          <Image
            src={beforeUrl}
            alt={`${title} before grooming`}
            width={800}
            height={600}
            className="h-full w-full object-cover"
            draggable={false}
          />
        </div>

        {/* Vertical divider & handle */}
        <div
          style={{ left: `${percent}%` }}
          className="pointer-events-none absolute inset-y-0 -translate-x-1/2"
        >
          <div className="h-full w-[2px] bg-[var(--accent-gold)] shadow-[0_0_12px_rgba(200,155,84,0.8)]" />
          <div className="absolute left-1/2 top-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--accent-gold)] bg-[var(--bg-primary)] text-[var(--accent-gold)] shadow-xl">
            <MoveHorizontal className="h-4 w-4" />
          </div>
        </div>

        <span className="pointer-events-none absolute left-4 top-4 rounded-full bg-black/75 px-3 py-1 text-[10px] font-semibold uppercase tracking-widest text-[#F5F2EB]">
          Before
        </span>
        <span className="pointer-events-none absolute right-4 top-4 rounded-full bg-[var(--accent-gold)] px-3 py-1 text-[10px] font-semibold uppercase tracking-widest text-[var(--accent-contrast)]">
          After
        </span>
      </div>

      <div className="flex items-center justify-between px-5 py-4">
        <div>
          <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
            {title}
          </h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Styled by {barberName} · Drag slider to compare
          </p>
        </div>
        <span className="text-xs font-semibold text-[var(--accent-gold)]">
          {percent}%
        </span>
      </div>
    </div>
  );
}
