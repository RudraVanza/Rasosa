"use client";

import { useCallback, useEffect, useState } from "react";
import { Award, Gift, Plus, QrCode } from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";
import { ActionButton } from "@/components/ui/Button";

interface OwnerReward {
  id: string;
  title: string;
  description: string;
  points_cost: number;
  reward_type: "free_service" | "percent_off" | "flat_off";
  value: number;
  is_active: boolean;
}

interface OwnerRedemption {
  id: string;
  code: string;
  points_spent: number;
  status: "pending" | "approved" | "redeemed" | "cancelled";
  created_at: string;
  rewards?: { title: string } | null;
  profiles?: { full_name: string; email: string | null } | null;
}

export function OwnerLoyaltyPanel() {
  const { pushToast } = useToast();
  const [rewards, setRewards] = useState<OwnerReward[]>([]);
  const [redemptions, setRedemptions] = useState<OwnerRedemption[]>([]);
  const [counterCode, setCounterCode] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newCost, setNewCost] = useState(200);
  const [newType, setNewType] = useState<"free_service" | "percent_off" | "flat_off">(
    "percent_off"
  );
  const [newValue, setNewValue] = useState(15);

  const loadData = useCallback(async () => {
    const res = await fetch("/api/admin/loyalty");
    if (res.ok) {
      const data = await res.json();
      setRewards(data.rewards ?? []);
      setRedemptions(data.redemptions ?? []);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRedemptionAction = async (
    payload: { redemptionId?: string; code?: string },
    status: "approved" | "redeemed" | "cancelled"
  ) => {
    const res = await fetch("/api/admin/loyalty", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, status }),
    });
    const data = await res.json();
    if (!res.ok) {
      pushToast({ type: "error", title: "Action failed", description: data.error });
      return;
    }
    pushToast({ type: "success", title: `Redemption marked ${status}` });
    setCounterCode("");
    loadData();
  };

  const handleCreateReward = async () => {
    if (!newTitle.trim()) return;
    const res = await fetch("/api/admin/loyalty", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "reward",
        payload: {
          title: newTitle.trim(),
          description: "",
          points_cost: Number(newCost),
          reward_type: newType,
          value: Number(newValue),
          is_active: true,
        },
      }),
    });
    if (res.ok) {
      pushToast({ type: "success", title: "Reward added to catalog" });
      setNewTitle("");
      loadData();
    }
  };

  return (
    <section className="space-y-8">
      {/* Counter Quick-Redeem */}
      <div className="rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-elevated)] p-6">
        <div className="flex items-center gap-2">
          <QrCode className="h-5 w-5 text-[var(--accent-gold)]" />
          <h2 className="font-display text-2xl font-semibold">
            Redeem Code at Counter
          </h2>
        </div>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          Enter or scan a customer&apos;s short code (e.g. <code>RDM-A1B2C3</code>) to redeem on the spot.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <input
            type="text"
            value={counterCode}
            onChange={(e) => setCounterCode(e.target.value)}
            placeholder="RDM-XXXXXX"
            className="w-56 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-4 py-2.5 font-mono text-sm uppercase"
          />
          <ActionButton
            type="button"
            size="sm"
            disabled={!counterCode.trim()}
            onClick={() => handleRedemptionAction({ code: counterCode }, "redeemed")}
          >
            Mark Redeemed
          </ActionButton>
        </div>
      </div>

      {/* Redemptions Queue */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6">
        <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-3">
          <Award className="h-5 w-5 text-[var(--accent-gold)]" />
          <h2 className="font-display text-2xl font-semibold">
            Customer Redemptions
          </h2>
        </div>
        <div className="mt-4 divide-y divide-[var(--border-subtle)]">
          {redemptions.length === 0 ? (
            <p className="py-4 text-sm text-[var(--text-muted)]">
              No redemptions yet.
            </p>
          ) : (
            redemptions.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-4 py-3.5 text-sm"
              >
                <div>
                  <p className="font-semibold text-[var(--text-primary)]">
                    {r.rewards?.title ?? "Reward"}{" "}
                    <code className="ml-1 font-mono text-xs text-[var(--accent-gold)]">
                      {r.code}
                    </code>
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {r.profiles?.full_name || r.profiles?.email} · {r.points_spent} pts ·{" "}
                    <span className="uppercase">{r.status}</span>
                  </p>
                </div>

                {(r.status === "pending" || r.status === "approved") && (
                  <div className="flex gap-2">
                    {r.status === "pending" && (
                      <ActionButton
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          handleRedemptionAction({ redemptionId: r.id }, "approved")
                        }
                      >
                        Approve
                      </ActionButton>
                    )}
                    <ActionButton
                      type="button"
                      size="sm"
                      onClick={() =>
                        handleRedemptionAction({ redemptionId: r.id }, "redeemed")
                      }
                    >
                      Redeem
                    </ActionButton>
                    <button
                      type="button"
                      onClick={() =>
                        handleRedemptionAction({ redemptionId: r.id }, "cancelled")
                      }
                      className="rounded-full border border-[var(--status-danger)]/40 px-3 py-1.5 text-xs font-semibold uppercase text-[var(--status-danger)]"
                    >
                      Cancel &amp; Refund
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Rewards Catalog Manager */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6">
        <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-3">
          <Gift className="h-5 w-5 text-[var(--accent-gold)]" />
          <h2 className="font-display text-2xl font-semibold">Rewards Catalog</h2>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-5">
          <input
            type="text"
            placeholder="Reward title"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 text-xs sm:col-span-2"
          />
          <input
            type="number"
            placeholder="Points cost"
            value={newCost}
            onChange={(e) => setNewCost(Number(e.target.value))}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 text-xs"
          />
          <select
            value={newType}
            onChange={(e) =>
              setNewType(
                e.target.value as "free_service" | "percent_off" | "flat_off"
              )
            }
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 text-xs"
          >
            <option value="free_service">Free Service</option>
            <option value="percent_off">% Off</option>
            <option value="flat_off">Flat ₹ Off</option>
          </select>
          <div className="flex gap-2">
            <input
              type="number"
              value={newValue}
              onChange={(e) => setNewValue(Number(e.target.value))}
              className="w-20 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2 py-2 text-xs"
            />
            <ActionButton type="button" size="sm" onClick={handleCreateReward}>
              <Plus className="h-3.5 w-3.5" />
              Add
            </ActionButton>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {rewards.map((rw) => (
            <div
              key={rw.id}
              className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-4 text-xs"
            >
              <div>
                <p className="font-semibold text-[var(--text-primary)]">{rw.title}</p>
                <p className="text-[var(--accent-gold)]">{rw.points_cost} pts</p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await fetch("/api/admin/loyalty", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      kind: "reward",
                      payload: { ...rw, is_active: !rw.is_active },
                    }),
                  });
                  loadData();
                }}
                className="rounded-full border border-[var(--border-subtle)] px-2.5 py-1 text-[10px] uppercase"
              >
                {rw.is_active ? "Active" : "Paused"}
              </button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
