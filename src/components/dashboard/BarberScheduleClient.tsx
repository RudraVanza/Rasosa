"use client";

import { useState } from "react";
import { Calendar } from "lucide-react";
import { SHOP_CONFIG } from "@/config/shop";
import { formatCurrency } from "@/lib/utils";
import type { Appointment } from "@/types/database";
import { useToast } from "@/components/ui/ToastProvider";
import { ActionButton } from "@/components/ui/Button";

export function BarberScheduleClient({
  initialAppointments,
}: {
  initialAppointments: Appointment[];
}) {
  const { pushToast } = useToast();
  const [appointments, setAppointments] = useState(initialAppointments);

  const updateStatus = async (id: string, status: "completed" | "no_show") => {
    const res = await fetch(`/api/barber/appointments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const data = await res.json();
    if (!res.ok) {
      pushToast({ type: "error", title: "Could not update", description: data.error });
      return;
    }
    setAppointments((prev) =>
      prev.map((a) => (a.id === id ? { ...a, status } : a))
    );
    pushToast({ type: "success", title: `Marked as ${status}` });
  };

  if (appointments.length === 0) {
    return (
      <div className="mt-8 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-8 text-center text-sm text-[var(--text-secondary)]">
        <Calendar className="mx-auto mb-3 h-6 w-6 text-[var(--accent-gold)]" />
        No upcoming appointments assigned yet.
      </div>
    );
  }

  return (
    <div className="mt-8 divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
      {appointments.map((appt) => (
        <div
          key={appt.id}
          className="flex flex-wrap items-center justify-between gap-4 p-5 text-sm"
        >
          <div>
            <p className="font-semibold text-[var(--text-primary)]">
              {new Date(appt.starts_at).toLocaleString("en-IN", {
                timeZone: SHOP_CONFIG.timezone,
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </p>
            <p className="text-xs text-[var(--text-secondary)]">
              Client: {appt.guest_name ?? "Registered Customer"} ·{" "}
              {appt.total_duration_min} mins · {formatCurrency(appt.final_price_inr)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-[var(--border-gold)] px-3 py-1 text-xs uppercase tracking-wider text-[var(--accent-gold)]">
              {appt.status}
            </span>
            {(appt.status === "confirmed" || appt.status === "pending") && (
              <>
                <ActionButton
                  type="button"
                  size="sm"
                  onClick={() => updateStatus(appt.id, "completed")}
                >
                  Complete
                </ActionButton>
                <button
                  type="button"
                  onClick={() => updateStatus(appt.id, "no_show")}
                  className="rounded-full border border-[var(--status-warning)]/40 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--status-warning)]"
                >
                  No-Show
                </button>
              </>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
