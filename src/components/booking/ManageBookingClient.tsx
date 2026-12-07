"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, Clock, Scissors, XCircle } from "lucide-react";
import { SHOP_CONFIG } from "@/config/shop";
import { formatCurrency } from "@/lib/utils";
import type { ManagedAppointmentDetails } from "@/lib/booking/service";
import type { AvailableSlot } from "@/lib/booking/slots";
import { getZonedDateString } from "@/lib/booking/timezone";
import { CalendarDatePicker } from "@/components/booking/CalendarDatePicker";
import { useToast } from "@/components/ui/ToastProvider";

export function ManageBookingClient({
  token,
  initialBooking,
}: {
  token: string;
  initialBooking: ManagedAppointmentDetails;
}) {
  const router = useRouter();
  const { pushToast } = useToast();
  const [booking, setBooking] = useState(initialBooking);
  const [rescheduleDate, setRescheduleDate] = useState(
    getZonedDateString(new Date(initialBooking.startsAtUtc), initialBooking.timezone)
  );
  const [slots, setSlots] = useState<AvailableSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [busy, setBusy] = useState(false);

  const loadSlots = async (dateStr: string) => {
    setLoadingSlots(true);
    try {
      const qs = new URLSearchParams({
        date: dateStr,
        serviceIds: booking.serviceIds.join(",") || "preview-svc-haircut",
        barberId: booking.barberId,
      });
      const res = await fetch(`/api/availability?${qs.toString()}`);
      const data = await res.json();
      setSlots(data.slots ?? []);
    } finally {
      setLoadingSlots(false);
    }
  };

  const handleReschedule = async (startsAtUtc: string) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/bookings/manage/${token}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ startsAtUtc }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast({ type: "error", title: "Could not reschedule", description: data.error });
        return;
      }
      pushToast({ type: "success", title: "Appointment rescheduled" });
      router.refresh();
      setBooking((b) => ({ ...b, startsAtUtc }));
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/bookings/manage/${token}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast({ type: "error", title: "Could not cancel", description: data.error });
        return;
      }
      pushToast({ type: "info", title: "Appointment cancelled" });
      setBooking((b) => ({ ...b, status: "cancelled", canModify: false }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl rounded-3xl border border-[var(--border-gold)] bg-[var(--bg-elevated)] p-7 sm:p-10">
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[var(--accent-gold)]">
            {SHOP_CONFIG.name}
          </p>
          <h1 className="font-display mt-1 text-3xl font-bold">Manage Booking</h1>
        </div>
        <span className="rounded-full border border-[var(--border-gold)] px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[var(--accent-gold)]">
          {booking.status}
        </span>
      </div>

      <div className="mt-6 space-y-3 text-sm">
        <p className="flex items-center gap-2 text-[var(--text-primary)]">
          <Calendar className="h-4 w-4 text-[var(--accent-gold)]" />
          {new Date(booking.startsAtUtc).toLocaleString("en-IN", {
            timeZone: booking.timezone,
            dateStyle: "full",
            timeStyle: "short",
          })}
        </p>
        <p className="flex items-center gap-2 text-[var(--text-secondary)]">
          <Scissors className="h-4 w-4 text-[var(--accent-gold)]" />
          {booking.serviceNames.join(", ")} with {booking.barberName}
        </p>
        <p className="flex items-center gap-2 text-[var(--text-secondary)]">
          <Clock className="h-4 w-4 text-[var(--accent-gold)]" />
          {booking.totalDurationMin} mins · Pay at Shop:{" "}
          <span className="font-semibold text-[var(--accent-gold)]">
            {formatCurrency(booking.finalPriceInr)}
          </span>
        </p>
      </div>

      {!booking.canModify ? (
        <div className="mt-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-4 text-xs text-[var(--text-secondary)]">
          {booking.status === "cancelled"
            ? "This appointment has been cancelled."
            : `Self-service changes are closed within ${booking.cancelCutoffMin / 60} hours of the appointment. Please call ${SHOP_CONFIG.phone}.`}
        </div>
      ) : (
        <div className="mt-8 space-y-6 border-t border-[var(--border-subtle)] pt-6">
          <div>
            <h2 className="font-display text-2xl font-semibold">Reschedule</h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Tap a new date on the calendar to view available slots.
            </p>
            <div className="mt-3 max-w-md">
              <CalendarDatePicker
                value={rescheduleDate}
                minDateStr={getZonedDateString(new Date(), booking.timezone)}
                onChange={(newDate) => {
                  setRescheduleDate(newDate);
                  loadSlots(newDate);
                }}
              />
            </div>
            {loadingSlots && (
              <p className="mt-3 text-xs text-[var(--text-muted)]">Checking open times...</p>
            )}
            {slots.length > 0 && (
              <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4">
                {slots.map((slot) => (
                  <button
                    key={slot.startsAtUtc}
                    type="button"
                    disabled={busy}
                    onClick={() => handleReschedule(slot.startsAtUtc)}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 text-xs font-semibold hover:border-[var(--accent-gold)]"
                  >
                    {slot.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="border-t border-[var(--border-subtle)] pt-5">
            <button
              type="button"
              disabled={busy}
              onClick={handleCancel}
              className="inline-flex items-center gap-2 rounded-full border border-[var(--status-danger)]/50 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[var(--status-danger)] hover:bg-[var(--status-danger)]/10"
            >
              <XCircle className="h-4 w-4" />
              Cancel Appointment
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
