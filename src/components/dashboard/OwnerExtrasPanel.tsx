"use client";

import { useCallback, useEffect, useState } from "react";
import { ImagePlus, Star, Ticket, Users } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import type { Barber } from "@/types/database";
import { useToast } from "@/components/ui/ToastProvider";
import { ActionButton } from "@/components/ui/Button";

interface WaitlistRow {
  id: string;
  contact_name: string;
  contact_email: string;
  preferred_date: string;
  status: string;
}

interface ReviewRow {
  id: string;
  author_name: string;
  rating: number;
  comment: string;
  is_approved: boolean;
  barbers?: { name: string } | null;
}

interface CouponRow {
  id: string;
  code: string;
  discount_type: string;
  discount_value: number;
  uses_count: number;
  is_active: boolean;
}

interface GiftCardRow {
  id: string;
  code: string;
  initial_balance_inr: number;
  remaining_balance_inr: number;
}

export function OwnerExtrasPanel({ barbers }: { barbers: Barber[] }) {
  const { pushToast } = useToast();
  const [waitlist, setWaitlist] = useState<WaitlistRow[]>([]);
  const [reviews, setReviews] = useState<ReviewRow[]>([]);
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [giftCards, setGiftCards] = useState<GiftCardRow[]>([]);

  // Coupon form
  const [couponCode, setCouponCode] = useState("");
  const [couponVal, setCouponVal] = useState(15);
  const [couponType, setCouponType] = useState<"percent" | "flat">("percent");

  // Gift card form
  const [gcCode, setGcCode] = useState("");
  const [gcBalance, setGcBalance] = useState(1000);

  // Gallery upload form
  const [galTitle, setGalTitle] = useState("");
  const [galCategory, setGalCategory] = useState("Haircut");
  const [galBarber, setGalBarber] = useState("");
  const [beforeFile, setBeforeFile] = useState<File | null>(null);
  const [afterFile, setAfterFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const loadAll = useCallback(async () => {
    const res = await fetch("/api/admin/extras");
    if (res.ok) {
      const data = await res.json();
      setWaitlist(data.waitlist ?? []);
      setReviews(data.reviews ?? []);
      setCoupons(data.coupons ?? []);
      setGiftCards(data.giftCards ?? []);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleGalleryUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!galTitle.trim() || !beforeFile || !afterFile) {
      pushToast({ type: "error", title: "Title, before, and after files required" });
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("title", galTitle.trim());
      fd.append("category", galCategory);
      if (galBarber) fd.append("barberId", galBarber);
      fd.append("beforeFile", beforeFile);
      fd.append("afterFile", afterFile);

      const res = await fetch("/api/admin/gallery", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        pushToast({ type: "error", title: "Upload failed", description: data.error });
        return;
      }
      pushToast({ type: "success", title: "Gallery transformation uploaded!" });
      setGalTitle("");
      setBeforeFile(null);
      setAfterFile(null);
    } finally {
      setUploading(false);
    }
  };

  return (
    <section className="space-y-8">
      {/* Review Moderation */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6">
        <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-3">
          <Star className="h-5 w-5 text-[var(--accent-gold)]" />
          <h2 className="font-display text-2xl font-semibold">Review Moderation</h2>
        </div>
        <div className="mt-4 divide-y divide-[var(--border-subtle)]">
          {reviews.length === 0 ? (
            <p className="py-4 text-xs text-[var(--text-muted)]">No customer reviews submitted yet.</p>
          ) : (
            reviews.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-4 py-3 text-xs">
                <div>
                  <p className="font-semibold text-[var(--text-primary)]">
                    {r.author_name} · {r.rating}★ ({r.barbers?.name ?? "Shop"})
                  </p>
                  <p className="mt-1 text-[var(--text-secondary)]">{r.comment}</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch("/api/admin/extras", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        kind: "review",
                        id: r.id,
                        isApproved: !r.is_approved,
                      }),
                    });
                    loadAll();
                  }}
                  className={`rounded-full px-3 py-1 font-semibold uppercase ${
                    r.is_approved
                      ? "bg-[var(--status-success)]/15 text-[var(--status-success)]"
                      : "border border-[var(--border-gold)] text-[var(--accent-gold)]"
                  }`}
                >
                  {r.is_approved ? "Published" : "Approve"}
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Coupons & Gift Cards */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6">
          <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-3">
            <Ticket className="h-5 w-5 text-[var(--accent-gold)]" />
            <h2 className="font-display text-2xl font-semibold">Coupons</h2>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <input
              type="text"
              placeholder="CODE20"
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value)}
              className="w-32 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 text-xs uppercase"
            />
            <select
              value={couponType}
              onChange={(e) => setCouponType(e.target.value as "percent" | "flat")}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2 py-2 text-xs"
            >
              <option value="percent">% Off</option>
              <option value="flat">₹ Flat</option>
            </select>
            <input
              type="number"
              value={couponVal}
              onChange={(e) => setCouponVal(Number(e.target.value))}
              className="w-20 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2 py-2 text-xs"
            />
            <ActionButton
              type="button"
              size="sm"
              onClick={async () => {
                if (!couponCode.trim()) return;
                const res = await fetch("/api/admin/extras", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    kind: "coupon",
                    payload: {
                      code: couponCode,
                      discount_type: couponType,
                      discount_value: Number(couponVal),
                    },
                  }),
                });
                if (res.ok) {
                  setCouponCode("");
                  loadAll();
                }
              }}
            >
              Create
            </ActionButton>
          </div>
          <div className="mt-4 space-y-2 text-xs">
            {coupons.map((c) => (
              <div key={c.id} className="flex justify-between rounded-xl bg-[var(--bg-primary)] px-3 py-2">
                <span>
                  <strong>{c.code}</strong> ({c.discount_value}
                  {c.discount_type === "percent" ? "%" : "₹"}) · {c.uses_count} uses
                </span>
                <span className={c.is_active ? "text-[var(--status-success)]" : "text-[var(--text-muted)]"}>
                  {c.is_active ? "Active" : "Inactive"}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6">
          <h2 className="font-display border-b border-[var(--border-subtle)] pb-3 text-2xl font-semibold">
            Gift Cards
          </h2>
          <div className="mt-4 flex flex-wrap gap-2">
            <input
              type="text"
              placeholder="GIFT-1000"
              value={gcCode}
              onChange={(e) => setGcCode(e.target.value)}
              className="w-36 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 text-xs uppercase"
            />
            <input
              type="number"
              value={gcBalance}
              onChange={(e) => setGcBalance(Number(e.target.value))}
              className="w-28 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 text-xs"
            />
            <ActionButton
              type="button"
              size="sm"
              onClick={async () => {
                if (!gcCode.trim()) return;
                const res = await fetch("/api/admin/extras", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    kind: "gift_card",
                    payload: {
                      code: gcCode,
                      initial_balance_inr: Number(gcBalance),
                    },
                  }),
                });
                if (res.ok) {
                  setGcCode("");
                  loadAll();
                }
              }}
            >
              Issue Card
            </ActionButton>
          </div>
          <div className="mt-4 space-y-2 text-xs">
            {giftCards.map((g) => (
              <div key={g.id} className="flex justify-between rounded-xl bg-[var(--bg-primary)] px-3 py-2">
                <strong>{g.code}</strong>
                <span className="text-[var(--accent-gold)]">
                  {formatCurrency(g.remaining_balance_inr)} / {formatCurrency(g.initial_balance_inr)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Gallery Upload + Waitlist */}
      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleGalleryUpload}
          className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6"
        >
          <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-3">
            <ImagePlus className="h-5 w-5 text-[var(--accent-gold)]" />
            <h2 className="font-display text-2xl font-semibold">
              Upload Before / After Photo
            </h2>
          </div>
          <input
            type="text"
            placeholder="Transformation title"
            value={galTitle}
            onChange={(e) => setGalTitle(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 text-xs"
          />
          <div className="grid gap-2 sm:grid-cols-2">
            <select
              value={galCategory}
              onChange={(e) => setGalCategory(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 text-xs"
            >
              <option value="Haircut">Haircut</option>
              <option value="Beard">Beard</option>
              <option value="Grooming">Grooming</option>
            </select>
            <select
              value={galBarber}
              onChange={(e) => setGalBarber(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 text-xs"
            >
              <option value="">Select Barber</option>
              {barbers.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-2 text-xs sm:grid-cols-2">
            <label className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-2">
              <span className="block text-[10px] uppercase text-[var(--text-muted)]">Before Image</span>
              <input type="file" accept="image/*" onChange={(e) => setBeforeFile(e.target.files?.[0] ?? null)} />
            </label>
            <label className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-2">
              <span className="block text-[10px] uppercase text-[var(--text-muted)]">After Image</span>
              <input type="file" accept="image/*" onChange={(e) => setAfterFile(e.target.files?.[0] ?? null)} />
            </label>
          </div>
          <ActionButton type="submit" size="sm" disabled={uploading}>
            {uploading ? "Uploading..." : "Upload to Gallery"}
          </ActionButton>
        </form>

        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6">
          <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-3">
            <Users className="h-5 w-5 text-[var(--accent-gold)]" />
            <h2 className="font-display text-2xl font-semibold">Waitlist Queue</h2>
          </div>
          <div className="mt-4 space-y-2 text-xs">
            {waitlist.length === 0 ? (
              <p className="text-[var(--text-muted)]">Waitlist is empty.</p>
            ) : (
              waitlist.map((w) => (
                <div key={w.id} className="flex justify-between rounded-xl bg-[var(--bg-primary)] px-3 py-2">
                  <div>
                    <p className="font-semibold">{w.contact_name}</p>
                    <p className="text-[var(--text-muted)]">{w.contact_email} · {w.preferred_date}</p>
                  </div>
                  <span className="uppercase text-[var(--accent-gold)]">{w.status}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
