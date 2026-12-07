"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Calendar,
  Copy,
  Download,
  Gift,
  LogOut,
  ShieldAlert,
  Sparkles,
  Trash2,
  User,
} from "lucide-react";
import {
  profileUpdateSchema,
  type ProfileUpdateInput,
} from "@/lib/validation/auth";
import { formatCurrency } from "@/lib/utils";
import type { Appointment, Barber, Profile } from "@/types/database";
import { LoyaltyProgressRing } from "@/components/loyalty/LoyaltyProgressRing";
import { QrCodeSvg } from "@/components/loyalty/QrCodeSvg";
import { useToast } from "@/components/ui/ToastProvider";
import { ActionButton } from "@/components/ui/Button";

export interface RewardItem {
  id: string;
  title: string;
  description: string;
  points_cost: number;
  reward_type: string;
  value: number;
}

export interface RedemptionItem {
  id: string;
  reward_id: string;
  points_spent: number;
  code: string;
  status: "pending" | "approved" | "redeemed" | "cancelled";
  created_at: string;
  rewards?: { title: string } | null;
}

export interface LedgerEntryRow {
  id: string;
  points: number;
  reason: string;
  created_at: string;
}

interface AccountPortalProps {
  profile: Profile;
  barbers: Barber[];
  appointments: Appointment[];
  pointsBalance: number;
  lifetimePoints: number;
  rewards: RewardItem[];
  redemptions: RedemptionItem[];
  ledger: LedgerEntryRow[];
  unauthorizedNotice?: boolean;
}

export function AccountPortal({
  profile,
  barbers,
  appointments,
  pointsBalance: initialBalance,
  lifetimePoints,
  rewards,
  redemptions: initialRedemptions,
  ledger: initialLedger,
  unauthorizedNotice = false,
}: AccountPortalProps) {
  const router = useRouter();
  const { pushToast } = useToast();
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [pointsBalance, setPointsBalance] = useState(initialBalance);
  const [redemptions, setRedemptions] = useState(initialRedemptions);
  const [ledger, setLedger] = useState(initialLedger);
  const [redeemingId, setRedeemingId] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ProfileUpdateInput>({
    resolver: zodResolver(profileUpdateSchema),
    defaultValues: {
      fullName: profile.full_name,
      phone: profile.phone ?? "",
      preferredBarberId: profile.preferred_barber_id ?? null,
      birthday: profile.birthday ?? "",
      notificationPrefs: {
        email: profile.notification_prefs?.email ?? true,
        whatsapp: profile.notification_prefs?.whatsapp ?? false,
        push: profile.notification_prefs?.push ?? true,
        in_app: profile.notification_prefs?.in_app ?? true,
      },
    },
  });

  const onSaveProfile = async (values: ProfileUpdateInput) => {
    const response = await fetch("/api/account/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...values,
        preferredBarberId: values.preferredBarberId || null,
      }),
    });
    const data = await response.json();

    if (!response.ok) {
      pushToast({
        type: "error",
        title: "Could not save profile",
        description: data.error ?? "Please verify your details.",
      });
      return;
    }

    pushToast({ type: "success", title: "Profile updated" });
    router.refresh();
  };

  const handleRedeemReward = async (reward: RewardItem) => {
    setRedeemingId(reward.id);
    try {
      const res = await fetch("/api/loyalty/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rewardId: reward.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast({
          type: "error",
          title: "Redemption failed",
          description: data.error,
        });
        return;
      }

      pushToast({
        type: "success",
        title: `Reward code ${data.redemption.code} created!`,
        description: "Show this code or QR at the shop counter.",
      });

      const refreshRes = await fetch("/api/loyalty/redeem");
      if (refreshRes.ok) {
        const fresh = await refreshRes.json();
        setPointsBalance(fresh.pointsBalance);
        setRedemptions(fresh.redemptions);
        setLedger(fresh.ledger);
      }
    } finally {
      setRedeemingId(null);
    }
  };

  const handleCopyReferral = async () => {
    if (!profile.referral_code) return;
    const shareUrl = `${window.location.origin}/signup?ref=${profile.referral_code}`;
    await navigator.clipboard.writeText(shareUrl);
    pushToast({
      type: "success",
      title: "Referral link copied",
      description: `Code: ${profile.referral_code}`,
    });
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      const response = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: deleteConfirmText }),
      });
      const data = await response.json();

      if (!response.ok) {
        pushToast({
          type: "error",
          title: "Deletion failed",
          description: data.error,
        });
        setDeleting(false);
        return;
      }

      pushToast({ type: "info", title: "Account deleted" });
      router.push("/");
      router.refresh();
    } catch {
      setDeleting(false);
      pushToast({ type: "error", title: "Network error" });
    }
  };

  return (
    <div className="space-y-10">
      {unauthorizedNotice && (
        <div className="flex items-center gap-3 rounded-2xl border border-[var(--status-warning)]/40 bg-[var(--status-warning)]/10 px-5 py-4 text-sm text-[var(--status-warning)]">
          <ShieldAlert className="h-5 w-5 shrink-0" />
          <span>You do not have permission to view that portal.</span>
        </div>
      )}

      {/* Header + Loyalty Ring */}
      <div className="flex flex-col justify-between gap-6 rounded-3xl border border-[var(--border-gold)] bg-[var(--bg-elevated)] p-6 lg:flex-row lg:items-center lg:p-8">
        <div>
          <span className="rounded-full border border-[var(--border-subtle)] px-3 py-1 text-[11px] uppercase tracking-widest text-[var(--text-secondary)]">
            Role: {profile.role}
          </span>
          <h1 className="font-display mt-3 text-4xl font-bold text-[var(--text-primary)]">
            {profile.full_name || "Royal Member"}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">{profile.email}</p>
          <div className="mt-5 flex flex-wrap gap-3">
            {profile.role === "owner" && (
              <ActionButton href="/admin" size="sm">
                Open Owner Dashboard
              </ActionButton>
            )}
            {(profile.role === "owner" || profile.role === "barber") && (
              <ActionButton href="/barber" variant="outline" size="sm">
                Barber Schedule
              </ActionButton>
            )}
            <form action="/auth/signout" method="post">
              <ActionButton type="submit" variant="ghost" size="sm">
                <LogOut className="h-4 w-4" />
                Sign Out
              </ActionButton>
            </form>
          </div>
        </div>

        <LoyaltyProgressRing
          pointsBalance={pointsBalance}
          lifetimePoints={lifetimePoints}
        />
      </div>

      {/* Rewards Catalog & Active Redemptions */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6">
        <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-4">
          <Gift className="h-5 w-5 text-[var(--accent-gold)]" />
          <h2 className="font-display text-2xl font-semibold">
            Rewards Catalog &amp; Vouchers
          </h2>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          {rewards.map((reward) => {
            const affordable = pointsBalance >= reward.points_cost;
            return (
              <div
                key={reward.id}
                className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-5"
              >
                <div>
                  <span className="text-xs font-semibold uppercase tracking-widest text-[var(--accent-gold)]">
                    {reward.points_cost} pts
                  </span>
                  <h3 className="font-display mt-2 text-xl font-semibold">
                    {reward.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {reward.description}
                  </p>
                </div>
                <div className="mt-5">
                  <ActionButton
                    type="button"
                    size="sm"
                    disabled={!affordable || redeemingId === reward.id}
                    onClick={() => handleRedeemReward(reward)}
                    className="w-full"
                  >
                    {redeemingId === reward.id
                      ? "Generating..."
                      : affordable
                      ? "Redeem Reward"
                      : `Need ${reward.points_cost - pointsBalance} more pts`}
                  </ActionButton>
                </div>
              </div>
            );
          })}
        </div>

        {redemptions.length > 0 && (
          <div className="mt-8 border-t border-[var(--border-subtle)] pt-6">
            <h3 className="text-xs font-semibold uppercase tracking-widest text-[var(--accent-gold)]">
              Your Redemption Codes (Show QR at Counter)
            </h3>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {redemptions.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center gap-4 rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-primary)] p-4"
                >
                  <QrCodeSvg value={r.code} size={84} />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-[var(--text-primary)]">
                      {r.rewards?.title ?? "Reward"}
                    </p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-[var(--accent-gold)]">
                      {r.code}
                    </p>
                    <p className="mt-1 text-xs uppercase tracking-wider text-[var(--text-muted)]">
                      Status: {r.status} · {r.points_spent} pts
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Profile & Notification Preferences */}
        <form
          onSubmit={handleSubmit(onSaveProfile)}
          className="space-y-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6 lg:col-span-7"
        >
          <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-4">
            <User className="h-5 w-5 text-[var(--accent-gold)]" />
            <h2 className="font-display text-2xl font-semibold">Profile &amp; Preferences</h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="acc-name"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
              >
                Full Name
              </label>
              <input
                id="acc-name"
                type="text"
                {...register("fullName")}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-4 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-gold)] focus:outline-none"
              />
              {errors.fullName && (
                <p className="mt-1 text-xs text-[var(--status-danger)]">
                  {errors.fullName.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="acc-phone"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
              >
                Phone
              </label>
              <input
                id="acc-phone"
                type="tel"
                {...register("phone")}
                placeholder="+91 98765 43210"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-4 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-gold)] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="acc-barber"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
              >
                Preferred Barber
              </label>
              <select
                id="acc-barber"
                {...register("preferredBarberId")}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-4 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-gold)] focus:outline-none"
              >
                <option value="">Any Available Barber</option>
                {barbers.map((barber) => (
                  <option key={barber.id} value={barber.id}>
                    {barber.name} ({barber.title})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="acc-birthday"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
              >
                Birthday (For Bonus Points)
              </label>
              <input
                id="acc-birthday"
                type="date"
                {...register("birthday")}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-4 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-gold)] focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-2.5 border-t border-[var(--border-subtle)] pt-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-gold)]">
              Notification Channels
            </p>
            <label className="flex items-center justify-between text-sm">
              <span>Email reminders &amp; confirmations</span>
              <input type="checkbox" {...register("notificationPrefs.email")} />
            </label>
            <label className="flex items-center justify-between text-sm">
              <span>In-app notifications</span>
              <input type="checkbox" {...register("notificationPrefs.in_app")} />
            </label>
            <label className="flex items-center justify-between text-sm">
              <span>Web Push browser alerts</span>
              <input type="checkbox" {...register("notificationPrefs.push")} />
            </label>
            <label className="flex items-center justify-between text-sm text-[var(--text-muted)]">
              <span>WhatsApp reminders (Stubbed until Phase 7)</span>
              <input
                type="checkbox"
                disabled
                {...register("notificationPrefs.whatsapp")}
              />
            </label>
          </div>

          <ActionButton type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving..." : "Save Profile"}
          </ActionButton>
        </form>

        {/* Referral, Points Ledger & Privacy Column */}
        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-[var(--accent-gold)]" />
              <h2 className="font-display text-2xl font-semibold">Referral Program</h2>
            </div>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              Both you and your friend earn 100 bonus points after their first completed visit.
            </p>
            <div className="mt-4 flex items-center justify-between rounded-xl border border-[var(--border-gold)] bg-[var(--bg-primary)] px-4 py-3">
              <code className="font-mono text-sm font-bold tracking-wider text-[var(--accent-gold)]">
                {profile.referral_code ?? "RCB-MEMBER"}
              </code>
              <button
                type="button"
                onClick={handleCopyReferral}
                className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)] hover:text-[var(--accent-gold)]"
              >
                <Copy className="h-4 w-4" />
                Copy Link
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6">
            <h2 className="font-display text-2xl font-semibold">Points Ledger</h2>
            {ledger.length === 0 ? (
              <p className="mt-3 text-xs text-[var(--text-muted)]">
                No points activity yet.
              </p>
            ) : (
              <div className="mt-3 max-h-56 divide-y divide-[var(--border-subtle)] overflow-y-auto text-xs">
                {ledger.map((entry) => (
                  <div key={entry.id} className="flex justify-between py-2.5">
                    <div>
                      <p className="text-[var(--text-primary)]">{entry.reason}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {new Date(entry.created_at).toLocaleDateString("en-IN")}
                      </p>
                    </div>
                    <span
                      className={
                        entry.points > 0
                          ? "font-semibold text-[var(--status-success)]"
                          : "font-semibold text-[var(--status-warning)]"
                      }
                    >
                      {entry.points > 0 ? `+${entry.points}` : entry.points}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6">
            <h2 className="font-display text-2xl font-semibold">Privacy &amp; Data</h2>
            <div className="mt-4 flex flex-wrap gap-3">
              <a
                href="/api/account/export"
                className="inline-flex items-center gap-2 rounded-full border border-[var(--border-gold)] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[var(--accent-gold)] hover:bg-[var(--accent-gold)]/10"
              >
                <Download className="h-4 w-4" />
                Export JSON
              </a>
            </div>
            <div className="mt-5 border-t border-[var(--border-subtle)] pt-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--status-danger)]">
                Delete Account
              </p>
              <div className="mt-2 flex gap-2">
                <input
                  type="text"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="DELETE"
                  aria-label="Type DELETE to confirm account deletion"
                  className="w-32 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  disabled={deleting || deleteConfirmText !== "DELETE"}
                  onClick={handleDeleteAccount}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--status-danger)] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white disabled:opacity-40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {deleting ? "Deleting..." : "Delete"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Appointment History */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-4">
          <div className="flex items-center gap-2">
            <Calendar className="h-5 w-5 text-[var(--accent-gold)]" />
            <h2 className="font-display text-2xl font-semibold">Appointment History</h2>
          </div>
          <ActionButton href="/book" size="sm">
            New Booking
          </ActionButton>
        </div>

        {appointments.length === 0 ? (
          <p className="py-8 text-center text-sm text-[var(--text-secondary)]">
            No appointments yet. Book your first visit to start earning Royal Points.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-[var(--border-subtle)]">
            {appointments.map((appt) => (
              <div
                key={appt.id}
                className="flex flex-wrap items-center justify-between gap-4 py-4 text-sm"
              >
                <div>
                  <p className="font-semibold text-[var(--text-primary)]">
                    {new Date(appt.starts_at).toLocaleString("en-IN", {
                      timeZone: "Asia/Kolkata",
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </p>
                  <p className="text-xs uppercase tracking-wider text-[var(--text-muted)]">
                    Status: {appt.status}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-[var(--accent-gold)]">
                    {formatCurrency(appt.final_price_inr)}
                  </p>
                  {appt.points_awarded > 0 && (
                    <p className="text-xs text-[var(--status-success)]">
                      +{appt.points_awarded} pts
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
