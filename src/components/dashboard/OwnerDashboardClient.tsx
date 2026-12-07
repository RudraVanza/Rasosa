"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Award,
  BarChart3,
  Calendar,
  CheckCircle2,
  Clock,
  Plus,
  Search,
  Settings,
  Sparkles,
  Tag,
  Trash2,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { OwnerLoyaltyPanel } from "@/components/dashboard/OwnerLoyaltyPanel";
import { OwnerAnalyticsPanel } from "@/components/dashboard/OwnerAnalyticsPanel";
import { OwnerExtrasPanel } from "@/components/dashboard/OwnerExtrasPanel";
import { MOTION_DURATION, MOTION_EASING } from "@/config/motion";
import { SHOP_CONFIG } from "@/config/shop";
import { formatCurrency, cn } from "@/lib/utils";
import {
  addDaysToDateString,
  formatTimeInZone,
  getZonedDateString,
  zonedWallTimeToUtc,
} from "@/lib/booking/timezone";
import type { AvailableSlot } from "@/lib/booking/slots";
import type { Appointment, Barber, Service, ShopSettings } from "@/types/database";
import { AnimatedCounter } from "@/components/motion/AnimatedCounter";
import { useToast } from "@/components/ui/ToastProvider";
import { ActionButton } from "@/components/ui/Button";

interface EnrichedAppointment extends Appointment {
  barbers?: { id: string; name: string; title: string } | null;
  profiles?: {
    id: string;
    full_name: string;
    email: string | null;
    phone: string | null;
    no_show_count: number;
    requires_owner_approval: boolean;
  } | null;
  appointment_services?: {
    service_name: string;
    duration_min: number;
    price_inr: number;
  }[];
}

interface CustomerRow {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  no_show_count: number;
  requires_owner_approval: boolean;
}

interface CustomerNoteRow {
  id: string;
  note: string;
  created_at: string;
}

interface TimeOffRow {
  id: string;
  barber_id: string | null;
  starts_at: string;
  ends_at: string;
  reason: string;
}

type AdminTab =
  | "appointments"
  | "customers"
  | "loyalty"
  | "analytics"
  | "extras"
  | "catalog";
type CalendarView = "list" | "day" | "week";

export function OwnerDashboardClient({
  initialAppointments,
  initialServices,
  initialBarbers,
  initialSettings,
  initialTimeOff,
}: {
  initialAppointments: EnrichedAppointment[];
  initialServices: Service[];
  initialBarbers: Barber[];
  initialSettings: ShopSettings | null;
  initialTimeOff: TimeOffRow[];
}) {
  const { pushToast } = useToast();
  const tz = initialSettings?.timezone ?? SHOP_CONFIG.timezone;
  const todayStr = useMemo(() => getZonedDateString(new Date(), tz), [tz]);

  const [tab, setTab] = useState<AdminTab>("appointments");
  const [viewMode, setViewMode] = useState<CalendarView>("list");
  const [filterDate, setFilterDate] = useState(todayStr);
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterBarber, setFilterBarber] = useState("all");
  const [loadingAppts, setLoadingAppts] = useState(false);
  const [appointments, setAppointments] = useState<EnrichedAppointment[]>(
    initialAppointments
  );

  // Points input map for unconfirmed completed visits
  const [pointsDrafts, setPointsDrafts] = useState<Record<string, number>>({});

  // Walk-in Modal
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [walkInServices, setWalkInServices] = useState<string[]>([]);
  const [walkInBarber, setWalkInBarber] = useState<string>("any");
  const [walkInDate, setWalkInDate] = useState(todayStr);
  const [walkInSlots, setWalkInSlots] = useState<AvailableSlot[]>([]);
  const [walkInSlotUtc, setWalkInSlotUtc] = useState("");
  const [walkInName, setWalkInName] = useState("");
  const [walkInEmail, setWalkInEmail] = useState("");
  const [walkInPhone, setWalkInPhone] = useState("");
  const [walkInSource, setWalkInSource] = useState<"walk_in" | "phone">("walk_in");
  const [submittingWalkIn, setSubmittingWalkIn] = useState(false);

  // Reschedule Modal
  const [rescheduleTarget, setRescheduleTarget] =
    useState<EnrichedAppointment | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState(todayStr);
  const [rescheduleSlots, setRescheduleSlots] = useState<AvailableSlot[]>([]);

  // Customers & Private Notes
  const [customerSearch, setCustomerSearch] = useState("");
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerRow | null>(null);
  const [customerNotes, setCustomerNotes] = useState<CustomerNoteRow[]>([]);
  const [newNote, setNewNote] = useState("");

  // Catalog & Settings
  const [services, setServices] = useState<Service[]>(initialServices);
  const [barbers] = useState<Barber[]>(initialBarbers);
  const [timeOff, setTimeOff] = useState<TimeOffRow[]>(initialTimeOff);
  const [autoAwardPoints, setAutoAwardPoints] = useState(
    initialSettings?.auto_award_points ?? false
  );
  const [walkInWaitEnabled, setWalkInWaitEnabled] = useState(
    initialSettings?.walk_in_wait_enabled ?? true
  );
  const [walkInWaitMinutes, setWalkInWaitMinutes] = useState(
    initialSettings?.walk_in_wait_minutes ?? 15
  );
  const [timeOffBarberId, setTimeOffBarberId] = useState<string>("all");
  const [timeOffDate, setTimeOffDate] = useState(todayStr);
  const [timeOffReason, setTimeOffReason] = useState("");

  const fetchAppointments = useCallback(async () => {
    setLoadingAppts(true);
    try {
      const qs = new URLSearchParams({
        date: filterDate,
        status: filterStatus,
        barberId: filterBarber,
      });
      if (viewMode === "week") {
        qs.set("endDate", addDaysToDateString(filterDate, 6));
      }
      const res = await fetch(`/api/admin/appointments?${qs.toString()}`);
      const data = await res.json();
      if (res.ok) setAppointments(data.appointments ?? []);
    } finally {
      setLoadingAppts(false);
    }
  }, [filterDate, filterStatus, filterBarber, viewMode]);

  useEffect(() => {
    fetchAppointments();
  }, [fetchAppointments]);

  const fetchCustomers = useCallback(async () => {
    const qs = new URLSearchParams();
    if (customerSearch.trim()) qs.set("q", customerSearch.trim());
    const res = await fetch(`/api/admin/customers?${qs.toString()}`);
    const data = await res.json();
    if (res.ok) setCustomers(data.customers ?? []);
  }, [customerSearch]);

  useEffect(() => {
    if (tab === "customers") fetchCustomers();
  }, [tab, fetchCustomers]);

  const openCustomerNotes = async (cust: CustomerRow) => {
    setSelectedCustomer(cust);
    const res = await fetch(`/api/admin/customers/${cust.id}/notes`);
    const data = await res.json();
    if (res.ok) setCustomerNotes(data.notes ?? []);
  };

  const handleStatusChange = async (
    id: string,
    status: Appointment["status"],
    confirmPoints?: number
  ) => {
    const res = await fetch(`/api/admin/appointments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, confirmPoints }),
    });
    const data = await res.json();
    if (!res.ok) {
      pushToast({ type: "error", title: "Update failed", description: data.error });
      return;
    }
    pushToast({
      type: "success",
      title:
        confirmPoints !== undefined
          ? `Awarded +${confirmPoints} pts`
          : `Marked ${status}`,
    });
    fetchAppointments();
  };

  const loadWalkInSlots = async (dateStr: string) => {
    if (walkInServices.length === 0) {
      pushToast({ type: "error", title: "Select at least one service first" });
      return;
    }
    const qs = new URLSearchParams({
      date: dateStr,
      serviceIds: walkInServices.join(","),
      barberId: walkInBarber,
    });
    const res = await fetch(`/api/availability?${qs.toString()}`);
    const data = await res.json();
    setWalkInSlots(data.slots ?? []);
  };

  const handleCreateWalkIn = async () => {
    if (!walkInSlotUtc || !walkInName.trim() || !walkInEmail.trim()) return;
    setSubmittingWalkIn(true);
    try {
      const res = await fetch("/api/admin/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceIds: walkInServices,
          barberId: walkInBarber === "any" ? null : walkInBarber,
          startsAtUtc: walkInSlotUtc,
          guestName: walkInName.trim(),
          guestEmail: walkInEmail.trim(),
          guestPhone: walkInPhone.trim(),
          source: walkInSource,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast({ type: "error", title: "Could not add booking", description: data.error });
        return;
      }
      pushToast({ type: "success", title: "Walk-in / phone booking added" });
      setWalkInOpen(false);
      setWalkInName("");
      setWalkInEmail("");
      setWalkInPhone("");
      setWalkInSlotUtc("");
      fetchAppointments();
    } finally {
      setSubmittingWalkIn(false);
    }
  };

  const loadRescheduleSlots = async (appt: EnrichedAppointment, dateStr: string) => {
    const firstSvc = services[0]?.id;
    const qs = new URLSearchParams({
      date: dateStr,
      serviceIds: firstSvc ?? "",
      barberId: appt.barber_id,
    });
    const res = await fetch(`/api/availability?${qs.toString()}`);
    const data = await res.json();
    setRescheduleSlots(data.slots ?? []);
  };

  const handleRescheduleSubmit = async (startsAtUtc: string) => {
    if (!rescheduleTarget) return;
    const res = await fetch(`/api/admin/appointments/${rescheduleTarget.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ startsAtUtc }),
    });
    const data = await res.json();
    if (!res.ok) {
      pushToast({ type: "error", title: "Reschedule failed", description: data.error });
      return;
    }
    pushToast({ type: "success", title: "Appointment rescheduled" });
    setRescheduleTarget(null);
    fetchAppointments();
  };

  const handleSaveSettings = async () => {
    const res = await fetch("/api/admin/catalog", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "settings",
        payload: {
          auto_award_points: autoAwardPoints,
          walk_in_wait_enabled: walkInWaitEnabled,
          walk_in_wait_minutes: Number(walkInWaitMinutes),
          min_notice_min: initialSettings?.min_notice_min ?? 120,
          cancel_cutoff_min: initialSettings?.cancel_cutoff_min ?? 180,
        },
      }),
    });
    if (res.ok) {
      pushToast({ type: "success", title: "Shop settings updated" });
    }
  };

  const handleAddTimeOff = async () => {
    if (!timeOffReason.trim()) return;
    const startsAtUtc = zonedWallTimeToUtc(timeOffDate, "00:00", tz).toISOString();
    const endsAtUtc = zonedWallTimeToUtc(
      addDaysToDateString(timeOffDate, 1),
      "00:00",
      tz
    ).toISOString();
    const res = await fetch("/api/admin/catalog", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "time_off",
        payload: {
          barberId: timeOffBarberId === "all" ? null : timeOffBarberId,
          startsAtUtc,
          endsAtUtc,
          reason: timeOffReason.trim(),
        },
      }),
    });
    const data = await res.json();
    if (res.ok && data.item) {
      setTimeOff((prev) => [data.item, ...prev]);
      setTimeOffReason("");
      pushToast({ type: "success", title: "Time off added" });
    }
  };

  const kpis = useMemo(() => {
    const active = appointments.filter((a) => a.status !== "cancelled");
    const revenue = active.reduce((sum, a) => sum + a.final_price_inr, 0);
    const pending = appointments.filter((a) => a.status === "pending").length;
    const awaitingPoints = appointments.filter(
      (a) =>
        a.status === "completed" &&
        a.customer_id !== null &&
        !a.points_confirmed_at &&
        a.points_suggested > 0
    ).length;
    return {
      total: active.length,
      revenue,
      pending,
      awaitingPoints,
    };
  }, [appointments]);

  return (
    <div className="space-y-8">
      {/* Header + Quick Walk-In Button */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[var(--accent-gold)]">
            Owner Command Center
          </p>
          <h1 className="font-display mt-1 text-4xl font-bold">
            Studio Operations
          </h1>
        </div>

        <ActionButton type="button" onClick={() => setWalkInOpen(true)}>
          <Plus className="h-4 w-4" />
          Add Walk-In / Phone Booking
        </ActionButton>
      </div>

      {/* Animated KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5">
          <p className="text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
            Active Bookings
          </p>
          <p className="font-display mt-2 text-3xl font-bold text-[var(--accent-gold)]">
            <AnimatedCounter value={kpis.total} />
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5">
          <p className="text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
            Projected Revenue
          </p>
          <p className="font-display mt-2 text-3xl font-bold text-[var(--text-primary)]">
            ₹<AnimatedCounter value={kpis.revenue} />
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5">
          <p className="text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
            Pending Approvals
          </p>
          <p className="font-display mt-2 text-3xl font-bold text-[var(--status-warning)]">
            <AnimatedCounter value={kpis.pending} />
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5">
          <p className="text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
            Points to Confirm
          </p>
          <p className="font-display mt-2 text-3xl font-bold text-[var(--status-success)]">
            <AnimatedCounter value={kpis.awaitingPoints} />
          </p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-3">
        {(
          [
            { id: "appointments", label: "Schedule & Calendar", icon: Calendar },
            { id: "customers", label: "Customers & Notes", icon: Users },
            { id: "loyalty", label: "Loyalty & Rewards", icon: Award },
            { id: "analytics", label: "Analytics & CSV", icon: BarChart3 },
            { id: "extras", label: "Reviews, Promos & Gallery", icon: Tag },
            { id: "catalog", label: "Services, Hours & Settings", icon: Settings },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                "inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-wider transition-colors",
                active
                  ? "bg-[var(--accent-gold)] text-[var(--accent-contrast)]"
                  : "border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-gold)]"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: APPOINTMENTS & CALENDAR */}
      {tab === "appointments" && (
        <section className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="date"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                aria-label="Filter date"
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 text-xs"
              />
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                aria-label="Filter status"
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 text-xs"
              >
                <option value="all">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="confirmed">Confirmed</option>
                <option value="completed">Completed</option>
                <option value="no_show">No-Show</option>
                <option value="cancelled">Cancelled</option>
              </select>
              <select
                value={filterBarber}
                onChange={(e) => setFilterBarber(e.target.value)}
                aria-label="Filter barber"
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 text-xs"
              >
                <option value="all">All Barbers</option>
                {barbers.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-1">
              {(["list", "day", "week"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  className={cn(
                    "rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-wider",
                    viewMode === mode
                      ? "bg-[var(--accent-gold)] text-[var(--accent-contrast)]"
                      : "text-[var(--text-secondary)]"
                  )}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          {loadingAppts ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-24 animate-pulse rounded-2xl bg-[var(--bg-elevated)]"
                />
              ))}
            </div>
          ) : viewMode === "day" ? (
            <div className="grid gap-4 md:grid-cols-3">
              {barbers.map((barber) => {
                const barberAppts = appointments.filter(
                  (a) => a.barber_id === barber.id
                );
                return (
                  <div
                    key={barber.id}
                    className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4"
                  >
                    <h3 className="font-display border-b border-[var(--border-subtle)] pb-2 text-xl font-semibold text-[var(--accent-gold)]">
                      {barber.name}
                    </h3>
                    <div className="mt-3 space-y-2.5">
                      {barberAppts.length === 0 ? (
                        <p className="text-xs text-[var(--text-muted)]">No bookings</p>
                      ) : (
                        barberAppts.map((appt) => (
                          <div
                            key={appt.id}
                            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-3 text-xs"
                          >
                            <div className="flex justify-between font-semibold">
                              <span>{formatTimeInZone(appt.starts_at, tz)}</span>
                              <span className="text-[var(--accent-gold)]">
                                {appt.status}
                              </span>
                            </div>
                            <p className="mt-1 text-[var(--text-primary)]">
                              {appt.profiles?.full_name || appt.guest_name || "Guest"}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : viewMode === "week" ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
              {Array.from({ length: 7 }).map((_, i) => {
                const d = addDaysToDateString(filterDate, i);
                const dayAppts = appointments.filter(
                  (a) => getZonedDateString(new Date(a.starts_at), tz) === d
                );
                return (
                  <div
                    key={d}
                    className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3"
                  >
                    <p className="border-b border-[var(--border-subtle)] pb-2 text-xs font-semibold text-[var(--accent-gold)]">
                      {d}
                    </p>
                    <div className="mt-2 space-y-2">
                      {dayAppts.map((a) => (
                        <div
                          key={a.id}
                          className="rounded-lg bg-[var(--bg-primary)] p-2 text-[11px]"
                        >
                          <p className="font-semibold">
                            {formatTimeInZone(a.starts_at, tz)}
                          </p>
                          <p className="truncate text-[var(--text-secondary)]">
                            {a.barbers?.name}:{" "}
                            {a.profiles?.full_name || a.guest_name || "Guest"}
                          </p>
                        </div>
                      ))}
                      {dayAppts.length === 0 && (
                        <p className="text-[11px] text-[var(--text-muted)]">Open</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : appointments.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-10 text-center text-sm text-[var(--text-secondary)]">
              No appointments match the selected date and filters.
            </div>
          ) : (
            <div className="space-y-3">
              <AnimatePresence>
                {appointments.map((appt) => {
                  const clientName =
                    appt.profiles?.full_name || appt.guest_name || "Guest";
                  const clientEmail =
                    appt.profiles?.email || appt.guest_email || "";
                  const needsPointsConfirmation =
                    appt.status === "completed" &&
                    appt.customer_id !== null &&
                    !appt.points_confirmed_at;
                  const draftPts =
                    pointsDrafts[appt.id] ?? appt.points_suggested;

                  return (
                    <motion.div
                      key={appt.id}
                      layout
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{
                        duration: MOTION_DURATION.fast,
                        ease: MOTION_EASING.luxury,
                      }}
                      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-[var(--text-primary)]">
                              {formatTimeInZone(appt.starts_at, tz)} –{" "}
                              {formatTimeInZone(appt.ends_at, tz)}
                            </span>
                            <span className="rounded-full border border-[var(--border-gold)] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--accent-gold)]">
                              {appt.status}
                            </span>
                            <span className="text-xs text-[var(--text-muted)]">
                              via {appt.source}
                            </span>
                          </div>
                          <p className="mt-1 text-sm font-medium text-[var(--text-primary)]">
                            {clientName}{" "}
                            <span className="text-xs text-[var(--text-muted)]">
                              ({clientEmail})
                            </span>
                          </p>
                          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                            Barber: {appt.barbers?.name ?? "Assigned"} ·{" "}
                            {(appt.appointment_services ?? [])
                              .map((s) => s.service_name)
                              .join(", ")}{" "}
                            · {formatCurrency(appt.final_price_inr)}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {appt.status === "pending" && (
                            <ActionButton
                              type="button"
                              size="sm"
                              onClick={() =>
                                handleStatusChange(appt.id, "confirmed")
                              }
                            >
                              Confirm
                            </ActionButton>
                          )}
                          {(appt.status === "confirmed" ||
                            appt.status === "pending") && (
                            <>
                              <ActionButton
                                type="button"
                                size="sm"
                                onClick={() =>
                                  handleStatusChange(appt.id, "completed")
                                }
                              >
                                Complete
                              </ActionButton>
                              <button
                                type="button"
                                onClick={() => {
                                  setRescheduleTarget(appt);
                                  setRescheduleDate(
                                    getZonedDateString(
                                      new Date(appt.starts_at),
                                      tz
                                    )
                                  );
                                  loadRescheduleSlots(
                                    appt,
                                    getZonedDateString(
                                      new Date(appt.starts_at),
                                      tz
                                    )
                                  );
                                }}
                                className="rounded-full border border-[var(--border-subtle)] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider hover:border-[var(--border-gold)]"
                              >
                                Reschedule
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleStatusChange(appt.id, "no_show")
                                }
                                className="rounded-full border border-[var(--status-warning)]/40 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--status-warning)]"
                              >
                                No-Show
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleStatusChange(appt.id, "cancelled")
                                }
                                className="rounded-full border border-[var(--status-danger)]/40 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--status-danger)]"
                              >
                                Cancel
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {needsPointsConfirmation && (
                        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-gold)] bg-[var(--bg-primary)] px-4 py-3 text-xs">
                          <span className="inline-flex items-center gap-1.5 text-[var(--accent-gold)]">
                            <Sparkles className="h-4 w-4" />
                            Auto-award is off. Confirm points for this visit:
                          </span>
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min={0}
                              value={draftPts}
                              onChange={(e) =>
                                setPointsDrafts((p) => ({
                                  ...p,
                                  [appt.id]: Number(e.target.value),
                                }))
                              }
                              aria-label="Points to award"
                              className="w-20 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-center font-semibold"
                            />
                            <ActionButton
                              type="button"
                              size="sm"
                              onClick={() =>
                                handleStatusChange(appt.id, "completed", draftPts)
                              }
                            >
                              Award Points
                            </ActionButton>
                          </div>
                        </div>
                      )}
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </section>
      )}

      {/* TAB 2: CUSTOMERS & PRIVATE NOTES */}
      {tab === "customers" && (
        <section className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-6">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[var(--text-muted)]" />
              <input
                type="text"
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                placeholder="Search customer by name, email, or phone..."
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] py-2.5 pl-10 pr-4 text-sm"
              />
            </div>

            <div className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
              {customers.length === 0 ? (
                <p className="p-6 text-center text-sm text-[var(--text-muted)]">
                  No registered customers found.
                </p>
              ) : (
                customers.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => openCustomerNotes(c)}
                    className="flex w-full items-center justify-between p-4 text-left hover:bg-[var(--bg-card)]"
                  >
                    <div>
                      <p className="font-semibold text-[var(--text-primary)]">
                        {c.full_name || c.email}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {c.email} · {c.phone || "No phone"}
                      </p>
                    </div>
                    {c.requires_owner_approval && (
                      <span className="rounded-full bg-[var(--status-danger)]/15 px-2.5 py-1 text-[10px] font-semibold uppercase text-[var(--status-danger)]">
                        {c.no_show_count} No-Shows
                      </span>
                    )}
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6 lg:col-span-6">
            {!selectedCustomer ? (
              <p className="text-sm text-[var(--text-muted)]">
                Select a customer to view preferences, allergies, and private staff notes.
              </p>
            ) : (
              <div className="space-y-5">
                <div className="flex items-start justify-between border-b border-[var(--border-subtle)] pb-4">
                  <div>
                    <h3 className="font-display text-2xl font-semibold">
                      {selectedCustomer.full_name || selectedCustomer.email}
                    </h3>
                    <p className="text-xs text-[var(--text-secondary)]">
                      No-shows: {selectedCustomer.no_show_count}
                    </p>
                  </div>

                  {selectedCustomer.requires_owner_approval && (
                    <ActionButton
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        await fetch("/api/admin/customers", {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            customerId: selectedCustomer.id,
                            requiresOwnerApproval: false,
                          }),
                        });
                        setSelectedCustomer({
                          ...selectedCustomer,
                          requires_owner_approval: false,
                        });
                        fetchCustomers();
                        pushToast({
                          type: "success",
                          title: "Cleared approval lock",
                        });
                      }}
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      Clear Approval Lock
                    </ActionButton>
                  )}
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newNote}
                    onChange={(e) => setNewNote(e.target.value)}
                    placeholder="Add private note (allergies, #2 guard fade, tea pref)..."
                    className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3.5 py-2 text-sm"
                  />
                  <ActionButton
                    type="button"
                    size="sm"
                    onClick={async () => {
                      if (!newNote.trim()) return;
                      const res = await fetch(
                        `/api/admin/customers/${selectedCustomer.id}/notes`,
                        {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ note: newNote.trim() }),
                        }
                      );
                      const data = await res.json();
                      if (res.ok && data.note) {
                        setCustomerNotes((prev) => [data.note, ...prev]);
                        setNewNote("");
                      }
                    }}
                  >
                    Save Note
                  </ActionButton>
                </div>

                <div className="space-y-2.5">
                  {customerNotes.map((n) => (
                    <div
                      key={n.id}
                      className="flex items-start justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-3 text-sm"
                    >
                      <p>{n.note}</p>
                      <button
                        type="button"
                        aria-label="Delete note"
                        onClick={async () => {
                          await fetch(
                            `/api/admin/customers/${selectedCustomer.id}/notes?noteId=${n.id}`,
                            { method: "DELETE" }
                          );
                          setCustomerNotes((prev) =>
                            prev.filter((item) => item.id !== n.id)
                          );
                        }}
                        className="text-[var(--text-muted)] hover:text-[var(--status-danger)]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* TAB 3: LOYALTY & REWARDS */}
      {tab === "loyalty" && <OwnerLoyaltyPanel />}

      {/* TAB 4: ANALYTICS */}
      {tab === "analytics" && <OwnerAnalyticsPanel />}

      {/* TAB 5: EXTRAS (REVIEWS, COUPONS, GIFT CARDS, GALLERY, WAITLIST) */}
      {tab === "extras" && <OwnerExtrasPanel barbers={barbers} />}

      {/* TAB 6: CATALOG, TIME OFF & SHOP SETTINGS */}
      {tab === "catalog" && (
        <section className="grid gap-8 lg:grid-cols-2">
          <div className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6">
            <h2 className="font-display text-2xl font-semibold">Shop Settings</h2>
            <label className="flex items-center justify-between text-sm">
              <span>Auto-award points on completion (default: Off)</span>
              <input
                type="checkbox"
                checked={autoAwardPoints}
                onChange={(e) => setAutoAwardPoints(e.target.checked)}
              />
            </label>
            <label className="flex items-center justify-between text-sm">
              <span>Show live walk-in wait indicator on Home</span>
              <input
                type="checkbox"
                checked={walkInWaitEnabled}
                onChange={(e) => setWalkInWaitEnabled(e.target.checked)}
              />
            </label>
            <div>
              <label className="mb-1 block text-xs uppercase tracking-wider text-[var(--text-secondary)]">
                Walk-in Wait Estimate (Minutes)
              </label>
              <input
                type="number"
                value={walkInWaitMinutes}
                onChange={(e) => setWalkInWaitMinutes(Number(e.target.value))}
                className="w-32 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 text-sm"
              />
            </div>
            <ActionButton type="button" size="sm" onClick={handleSaveSettings}>
              <CheckCircle2 className="h-4 w-4" />
              Save Settings
            </ActionButton>
          </div>

          <div className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6">
            <h2 className="font-display text-2xl font-semibold">
              Time Off &amp; Shop Holidays
            </h2>
            <div className="grid gap-2 sm:grid-cols-3">
              <select
                value={timeOffBarberId}
                onChange={(e) => setTimeOffBarberId(e.target.value)}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 text-xs"
              >
                <option value="all">Full Shop Holiday</option>
                {barbers.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={timeOffDate}
                onChange={(e) => setTimeOffDate(e.target.value)}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={timeOffReason}
                onChange={(e) => setTimeOffReason(e.target.value)}
                placeholder="Reason (e.g. Diwali)"
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 text-xs"
              />
            </div>
            <ActionButton type="button" size="sm" onClick={handleAddTimeOff}>
              Add Block
            </ActionButton>

            <div className="space-y-2 pt-2">
              {timeOff.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 text-xs"
                >
                  <span>
                    {getZonedDateString(new Date(t.starts_at), tz)} · {t.reason}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch(
                        `/api/admin/catalog?kind=time_off&id=${t.id}`,
                        { method: "DELETE" }
                      );
                      setTimeOff((prev) => prev.filter((item) => item.id !== t.id));
                    }}
                    className="text-[var(--status-danger)]"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6 lg:col-span-2">
            <h2 className="font-display text-2xl font-semibold">Services Catalog</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {services.map((svc) => (
                <div
                  key={svc.id}
                  className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-3.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[var(--text-primary)]">
                      {svc.name}
                    </p>
                    <p className="text-[var(--text-muted)]">
                      {svc.duration_min}m · {formatCurrency(svc.price_inr)} ·{" "}
                      {svc.points_earned} pts
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await fetch("/api/admin/catalog", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          kind: "service",
                          payload: { ...svc, is_active: !svc.is_active },
                        }),
                      });
                      const data = await res.json();
                      if (res.ok && data.item) {
                        setServices((prev) =>
                          prev.map((s) => (s.id === svc.id ? data.item : s))
                        );
                      }
                    }}
                    className={cn(
                      "rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase",
                      svc.is_active
                        ? "bg-[var(--status-success)]/15 text-[var(--status-success)]"
                        : "bg-[var(--bg-card)] text-[var(--text-muted)]"
                    )}
                  >
                    {svc.is_active ? "Active" : "Paused"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* WALK-IN / PHONE BOOKING MODAL */}
      <AnimatePresence>
        {walkInOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          >
            <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-[var(--border-gold)] bg-[var(--bg-elevated)] p-6">
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
                <h2 className="font-display text-2xl font-semibold">
                  Manual Walk-In / Phone Booking
                </h2>
                <button
                  type="button"
                  onClick={() => setWalkInOpen(false)}
                  aria-label="Close modal"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-4 space-y-4 text-sm">
                <div className="flex gap-3">
                  <label className="inline-flex items-center gap-1.5 text-xs">
                    <input
                      type="radio"
                      checked={walkInSource === "walk_in"}
                      onChange={() => setWalkInSource("walk_in")}
                    />
                    Walk-In
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-xs">
                    <input
                      type="radio"
                      checked={walkInSource === "phone"}
                      onChange={() => setWalkInSource("phone")}
                    />
                    Phone Booking
                  </label>
                </div>

                <div>
                  <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider">
                    Services
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {services.map((s) => {
                      const picked = walkInServices.includes(s.id);
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() =>
                            setWalkInServices((prev) =>
                              prev.includes(s.id)
                                ? prev.filter((x) => x !== s.id)
                                : [...prev, s.id]
                            )
                          }
                          className={cn(
                            "rounded-full border px-3 py-1 text-xs",
                            picked
                              ? "border-[var(--accent-gold)] bg-[var(--accent-gold)] text-[var(--accent-contrast)]"
                              : "border-[var(--border-subtle)]"
                          )}
                        >
                          {s.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <select
                    value={walkInBarber}
                    onChange={(e) => setWalkInBarber(e.target.value)}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 text-xs"
                  >
                    <option value="any">Any Available</option>
                    {barbers.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={walkInDate}
                    onChange={(e) => setWalkInDate(e.target.value)}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 text-xs"
                  />
                  <ActionButton
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => loadWalkInSlots(walkInDate)}
                  >
                    <Clock className="h-3.5 w-3.5" />
                    Find Slots
                  </ActionButton>
                </div>

                {walkInSlots.length > 0 && (
                  <div className="grid grid-cols-4 gap-2">
                    {walkInSlots.map((slot) => (
                      <button
                        key={slot.startsAtUtc}
                        type="button"
                        onClick={() => setWalkInSlotUtc(slot.startsAtUtc)}
                        className={cn(
                          "rounded-lg border px-2 py-1.5 text-xs",
                          walkInSlotUtc === slot.startsAtUtc
                            ? "border-[var(--accent-gold)] bg-[var(--accent-gold)] text-[var(--accent-contrast)]"
                            : "border-[var(--border-subtle)]"
                        )}
                      >
                        {slot.label}
                      </button>
                    ))}
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-3">
                  <input
                    type="text"
                    placeholder="Client Name *"
                    value={walkInName}
                    onChange={(e) => setWalkInName(e.target.value)}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 text-xs"
                  />
                  <input
                    type="email"
                    placeholder="Client Email *"
                    value={walkInEmail}
                    onChange={(e) => setWalkInEmail(e.target.value)}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 text-xs"
                  />
                  <input
                    type="tel"
                    placeholder="Phone"
                    value={walkInPhone}
                    onChange={(e) => setWalkInPhone(e.target.value)}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 text-xs"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <ActionButton
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setWalkInOpen(false)}
                  >
                    Cancel
                  </ActionButton>
                  <ActionButton
                    type="button"
                    size="sm"
                    disabled={submittingWalkIn || !walkInSlotUtc}
                    onClick={handleCreateWalkIn}
                  >
                    {submittingWalkIn ? "Saving..." : "Create Booking"}
                  </ActionButton>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* RESCHEDULE MODAL */}
      <AnimatePresence>
        {rescheduleTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          >
            <div className="w-full max-w-md rounded-3xl border border-[var(--border-gold)] bg-[var(--bg-elevated)] p-6">
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
                <h2 className="font-display text-2xl font-semibold">
                  Reschedule Booking
                </h2>
                <button
                  type="button"
                  onClick={() => setRescheduleTarget(null)}
                  aria-label="Close"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="mt-4 space-y-4">
                <div className="flex gap-2">
                  <input
                    type="date"
                    value={rescheduleDate}
                    onChange={(e) => {
                      setRescheduleDate(e.target.value);
                      loadRescheduleSlots(rescheduleTarget, e.target.value);
                    }}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 text-xs"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {rescheduleSlots.map((slot) => (
                    <button
                      key={slot.startsAtUtc}
                      type="button"
                      onClick={() => handleRescheduleSubmit(slot.startsAtUtc)}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2 py-2 text-xs hover:border-[var(--accent-gold)]"
                    >
                      {slot.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
