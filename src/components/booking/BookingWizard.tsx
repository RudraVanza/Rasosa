"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  CalendarPlus,
  Check,
  Clock,
  Download,
  Mail,
  Scissors,
  Sparkles,
  Tag,
  Users,
} from "lucide-react";
import { MOTION_DURATION, MOTION_EASING, MOTION_SPRING } from "@/config/motion";
import { SHOP_CONFIG } from "@/config/shop";
import { formatCurrency, cn } from "@/lib/utils";
import type { AvailableSlot } from "@/lib/booking/slots";
import { addDaysToDateString, getZonedDateString } from "@/lib/booking/timezone";
import type { Barber, Service } from "@/types/database";
import { CalendarDatePicker } from "@/components/booking/CalendarDatePicker";
import { useToast } from "@/components/ui/ToastProvider";
import { ActionButton } from "@/components/ui/Button";

interface BookingWizardProps {
  services: Service[];
  barbers: Barber[];
  timezone: string;
  bookingWindowDays: number | null;
  initialServiceSlug?: string;
  initialBarberSlug?: string;
  signedInUser: {
    id: string;
    email: string | null;
    fullName: string;
  } | null;
}

interface ConfirmedBooking {
  appointmentId: string;
  assignedBarberName: string;
  status: string;
  startsAtUtc: string;
  endsAtUtc: string;
  finalPriceInr: number;
  pointsSuggested: number;
  serviceNames: string[];
  manageUrl: string;
  icsContent: string;
  googleCalendarUrl: string;
}

const STEPS = [
  { num: 1, label: "Services" },
  { num: 2, label: "Barber" },
  { num: 3, label: "Date & Time" },
  { num: 4, label: "Confirm" },
] as const;

const CONFETTI_PIECES = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  x: ((i % 6) - 2.5) * 42,
  y: -70 - (i % 3) * 38,
  rotate: (i % 2 === 0 ? 1 : -1) * (45 + i * 18),
  delay: (i % 5) * 0.04,
}));

export function BookingWizard({
  services,
  barbers,
  timezone,
  bookingWindowDays,
  initialServiceSlug,
  initialBarberSlug,
  signedInUser,
}: BookingWizardProps) {
  const { pushToast } = useToast();
  const reduceMotion = useReducedMotion();

  const initialServiceId = services.find((s) => s.slug === initialServiceSlug)?.id;
  const initialBarberId = barbers.find((b) => b.slug === initialBarberSlug)?.id;

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>(
    initialServiceId ? [initialServiceId] : []
  );
  // null === "Any available barber"
  const [selectedBarberId, setSelectedBarberId] = useState<string | null>(
    initialBarberId ?? null
  );

  const todayStr = useMemo(
    () => getZonedDateString(new Date(), timezone),
    [timezone]
  );
  const maxDateStr = useMemo(
    () =>
      typeof bookingWindowDays === "number" && bookingWindowDays > 0
        ? addDaysToDateString(todayStr, bookingWindowDays)
        : null,
    [todayStr, bookingWindowDays]
  );

  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [slots, setSlots] = useState<AvailableSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<AvailableSlot | null>(null);

  // Coupon & notes
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountInr: number;
  } | null>(null);
  const [waitlistOpen, setWaitlistOpen] = useState(false);
  const [waitlistName, setWaitlistName] = useState(signedInUser?.fullName ?? "");
  const [waitlistEmail, setWaitlistEmail] = useState(signedInUser?.email ?? "");
  const [joiningWaitlist, setJoiningWaitlist] = useState(false);
  const [notes, setNotes] = useState("");

  // Guest verification state (Email OTP default)
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestChallengeToken, setGuestChallengeToken] = useState("");
  const [guestOtpCode, setGuestOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [previewOtpHint, setPreviewOtpHint] = useState<string | null>(null);
  const [honeypot, setHoneypot] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState<ConfirmedBooking | null>(null);

  const selectedServices = useMemo(
    () => services.filter((s) => selectedServiceIds.includes(s.id)),
    [services, selectedServiceIds]
  );
  const totalDurationMin = useMemo(
    () => selectedServices.reduce((sum, s) => sum + s.duration_min, 0),
    [selectedServices]
  );
  const subtotalInr = useMemo(
    () => selectedServices.reduce((sum, s) => sum + s.price_inr, 0),
    [selectedServices]
  );
  const totalPoints = useMemo(
    () => selectedServices.reduce((sum, s) => sum + s.points_earned, 0),
    [selectedServices]
  );
  const finalPriceInr = Math.max(
    0,
    subtotalInr - (appliedCoupon?.discountInr ?? 0)
  );

  const goToStep = (next: 1 | 2 | 3 | 4) => {
    setDirection(next > step ? 1 : -1);
    setStep(next);
  };

  const toggleService = (id: string) => {
    setSelectedServiceIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
    setSelectedSlot(null);
    setAppliedCoupon(null);
  };

  const fetchSlots = async (dateStr: string) => {
    if (selectedServiceIds.length === 0) return;
    setLoadingSlots(true);
    setSelectedSlot(null);
    try {
      const qs = new URLSearchParams({
        date: dateStr,
        serviceIds: selectedServiceIds.join(","),
        barberId: selectedBarberId ?? "any",
      });
      const res = await fetch(`/api/availability?${qs.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        pushToast({
          type: "error",
          title: "Could not load slots",
          description: data.error,
        });
        setSlots([]);
        return;
      }
      setSlots(data.slots ?? []);
    } catch {
      pushToast({ type: "error", title: "Unable to check availability" });
    } finally {
      setLoadingSlots(false);
    }
  };

  useEffect(() => {
    if (step === 3 && selectedServiceIds.length > 0) {
      fetchSlots(selectedDate);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, selectedDate, selectedBarberId]);

  const handleValidateCoupon = async () => {
    if (!couponCode.trim()) return;
    const res = await fetch("/api/coupons/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: couponCode.trim(), subtotalInr }),
    });
    const data = await res.json();
    if (!res.ok || !data.valid) {
      setAppliedCoupon(null);
      pushToast({
        type: "error",
        title: "Invalid coupon",
        description: data.error,
      });
      return;
    }
    setAppliedCoupon({ code: data.code, discountInr: data.discountInr });
    pushToast({
      type: "success",
      title: `Coupon ${data.code} applied`,
      description: `Saved ${formatCurrency(data.discountInr)}`,
    });
  };

  const handleSendGuestOtp = async () => {
    if (!guestEmail.trim()) {
      pushToast({ type: "error", title: "Enter your email address first" });
      return;
    }
    setSendingOtp(true);
    try {
      const res = await fetch("/api/bookings/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: guestEmail.trim(),
          companyWebsite: honeypot,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast({
          type: "error",
          title: "OTP request failed",
          description: data.error,
        });
        return;
      }
      setGuestChallengeToken(data.challengeToken);
      setOtpSent(true);
      setPreviewOtpHint(data.previewOtpHint ?? null);
      pushToast({
        type: "success",
        title: "Verification code sent",
        description: data.previewOtpHint
          ? "Preview mode: check the verification hint below."
          : `Check ${guestEmail} for your 6-digit code.`,
      });
    } finally {
      setSendingOtp(false);
    }
  };

  const handleConfirmBooking = async () => {
    if (!selectedSlot) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceIds: selectedServiceIds,
          barberId: selectedBarberId,
          startsAtUtc: selectedSlot.startsAtUtc,
          couponCode: appliedCoupon?.code,
          notes: notes.trim() || undefined,
          guestName: signedInUser ? undefined : guestName.trim(),
          guestEmail: signedInUser ? undefined : guestEmail.trim(),
          guestPhone: signedInUser ? undefined : guestPhone.trim(),
          guestOtpCode: signedInUser ? undefined : guestOtpCode.trim(),
          guestChallengeToken: signedInUser ? undefined : guestChallengeToken,
          companyWebsite: honeypot,
        }),
      });
      const data = await res.json();

      if (res.status === 409) {
        pushToast({
          type: "error",
          title: "Slot just taken",
          description: data.error,
        });
        goToStep(3);
        await fetchSlots(selectedDate);
        return;
      }

      if (!res.ok) {
        pushToast({
          type: "error",
          title: "Booking could not be completed",
          description: data.error,
        });
        return;
      }

      setConfirmed(data.booking);
    } finally {
      setSubmitting(false);
    }
  };

  const downloadIcs = () => {
    if (!confirmed) return;
    const blob = new Blob([confirmed.icsContent], {
      type: "text/calendar;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `royal-cut-appointment-${confirmed.appointmentId.slice(0, 8)}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (confirmed) {
    return (
      <div className="relative mx-auto max-w-2xl overflow-hidden rounded-3xl border border-[var(--border-gold)] bg-[var(--bg-elevated)] p-8 text-center shadow-2xl sm:p-12">
        {/* Lightweight confetti burst (transform + opacity only) */}
        {!reduceMotion && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-20 -translate-x-1/2"
          >
            {CONFETTI_PIECES.map((piece) => (
              <motion.span
                key={piece.id}
                initial={{ opacity: 1, x: 0, y: 0, scale: 0.6, rotate: 0 }}
                animate={{
                  opacity: [1, 1, 0],
                  x: piece.x,
                  y: piece.y,
                  scale: [0.6, 1.1, 0.8],
                  rotate: piece.rotate,
                }}
                transition={{
                  duration: 1.2,
                  delay: piece.delay,
                  ease: MOTION_EASING.luxury,
                }}
                className="absolute h-2.5 w-2.5 rounded-sm bg-[var(--accent-gold)]"
              />
            ))}
          </div>
        )}

        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-[var(--border-gold)] bg-[var(--accent-gold)]/15 text-[var(--accent-gold)]">
          <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none">
            <motion.path
              d="M5 13l4 4L19 7"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.55, ease: MOTION_EASING.luxury }}
            />
          </svg>
        </div>

        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.26em] text-[var(--accent-gold)]">
          {confirmed.status === "pending"
            ? "Pending Owner Confirmation"
            : "Appointment Confirmed"}
        </p>
        <h2 className="font-display mt-2 text-4xl font-bold text-[var(--text-primary)]">
          We&apos;ll See You Soon
        </h2>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          {new Date(confirmed.startsAtUtc).toLocaleString("en-IN", {
            timeZone: timezone,
            dateStyle: "full",
            timeStyle: "short",
          })}{" "}
          with <span className="font-semibold text-[var(--text-primary)]">{confirmed.assignedBarberName}</span>
        </p>

        <div className="mt-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-5 text-left text-sm">
          <div className="flex justify-between py-1">
            <span className="text-[var(--text-secondary)]">Services</span>
            <span className="font-medium text-[var(--text-primary)]">
              {confirmed.serviceNames.join(", ")}
            </span>
          </div>
          <div className="flex justify-between py-1">
            <span className="text-[var(--text-secondary)]">Pay at Shop</span>
            <span className="font-semibold text-[var(--accent-gold)]">
              {formatCurrency(confirmed.finalPriceInr)}
            </span>
          </div>
          {confirmed.pointsSuggested > 0 && (
            <div className="flex justify-between py-1">
              <span className="text-[var(--text-secondary)]">
                Pending Loyalty Points
              </span>
              <span className="text-[var(--status-success)]">
                +{confirmed.pointsSuggested} pts on completion
              </span>
            </div>
          )}
        </div>

        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <ActionButton type="button" onClick={downloadIcs} variant="outline" size="sm">
            <Download className="h-4 w-4" />
            Download .ics
          </ActionButton>
          <a
            href={confirmed.googleCalendarUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-full border border-[var(--border-gold)] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[var(--accent-gold)] hover:bg-[var(--accent-gold)]/10"
          >
            <CalendarPlus className="h-4 w-4" />
            Google Calendar
          </a>
        </div>

        <div className="mt-6 border-t border-[var(--border-subtle)] pt-5 text-xs text-[var(--text-secondary)]">
          Need to reschedule or cancel?{" "}
          <Link
            href={confirmed.manageUrl}
            className="font-semibold text-[var(--accent-gold)] underline"
          >
            Open your secure booking link
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      {/* Main Interactive Wizard */}
      <div className="lg:col-span-8">
        {/* Animated Step Indicator */}
        <nav aria-label="Booking steps" className="mb-8">
          <ol className="grid grid-cols-4 gap-2">
            {STEPS.map((s) => {
              const isActive = step === s.num;
              const isDone = step > s.num;
              return (
                <li key={s.num}>
                  <button
                    type="button"
                    disabled={s.num > step}
                    onClick={() => {
                      if (s.num < step) goToStep(s.num);
                    }}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-colors",
                      isActive
                        ? "border-[var(--accent-gold)] bg-[var(--accent-gold)]/15 text-[var(--accent-gold)]"
                        : isDone
                        ? "border-[var(--border-gold)] bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 text-[var(--text-muted)]"
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px]",
                        isActive || isDone
                          ? "bg-[var(--accent-gold)] text-[var(--accent-contrast)]"
                          : "bg-[var(--bg-card)] text-[var(--text-muted)]"
                      )}
                    >
                      {isDone ? <Check className="h-3 w-3" /> : s.num}
                    </span>
                    <span className="truncate">{s.label}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        <div className="overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6 sm:p-8">
          <AnimatePresence mode="wait" initial={false}>
            {step === 1 && (
              <motion.div
                key="step-1"
                initial={{ opacity: 0, x: reduceMotion ? 0 : direction * 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: reduceMotion ? 0 : direction * -24 }}
                transition={{ duration: MOTION_DURATION.fast, ease: MOTION_EASING.luxury }}
              >
                <h2 className="font-display text-3xl font-semibold">
                  Select Your Services
                </h2>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  Pick one or more rituals—we&apos;ll combine durations automatically.
                </p>

                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  {services.map((service) => {
                    const checked = selectedServiceIds.includes(service.id);
                    return (
                      <motion.button
                        key={service.id}
                        type="button"
                        whileTap={{ scale: 0.98 }}
                        transition={MOTION_SPRING.tactile}
                        onClick={() => toggleService(service.id)}
                        className={cn(
                          "flex flex-col justify-between rounded-2xl border p-4 text-left transition-colors",
                          checked
                            ? "border-[var(--accent-gold)] bg-[var(--accent-gold)]/10"
                            : "border-[var(--border-subtle)] bg-[var(--bg-primary)] hover:border-[var(--border-gold)]"
                        )}
                      >
                        <div className="flex w-full items-start justify-between gap-2">
                          <div>
                            <p className="font-display text-xl font-semibold text-[var(--text-primary)]">
                              {service.name}
                            </p>
                            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                              {service.duration_min} mins · +{service.points_earned} pts
                            </p>
                          </div>
                          <span className="font-semibold text-[var(--accent-gold)]">
                            {formatCurrency(service.price_inr)}
                          </span>
                        </div>
                      </motion.button>
                    );
                  })}
                </div>

                <div className="mt-8 flex justify-end">
                  <ActionButton
                    type="button"
                    disabled={selectedServiceIds.length === 0}
                    onClick={() => goToStep(2)}
                  >
                    Choose Barber
                    <ArrowRight className="h-4 w-4" />
                  </ActionButton>
                </div>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="step-2"
                initial={{ opacity: 0, x: reduceMotion ? 0 : direction * 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: reduceMotion ? 0 : direction * -24 }}
                transition={{ duration: MOTION_DURATION.fast, ease: MOTION_EASING.luxury }}
              >
                <h2 className="font-display text-3xl font-semibold">
                  Choose Your Barber
                </h2>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  Select a specialist or let us assign the first available master barber.
                </p>

                <div className="mt-6 space-y-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedBarberId(null);
                      setSelectedSlot(null);
                    }}
                    className={cn(
                      "flex w-full items-center justify-between rounded-2xl border p-4 text-left transition-colors",
                      selectedBarberId === null
                        ? "border-[var(--accent-gold)] bg-[var(--accent-gold)]/10"
                        : "border-[var(--border-subtle)] bg-[var(--bg-primary)] hover:border-[var(--border-gold)]"
                    )}
                  >
                    <div className="flex items-center gap-4">
                      <span className="flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border-gold)] bg-[var(--bg-elevated)] text-[var(--accent-gold)]">
                        <Users className="h-5 w-5" />
                      </span>
                      <div>
                        <p className="font-display text-xl font-semibold">
                          Any Available Barber
                        </p>
                        <p className="text-xs text-[var(--text-secondary)]">
                          Fastest slot availability — assigned atomically on confirmation
                        </p>
                      </div>
                    </div>
                  </button>

                  {barbers.map((barber) => {
                    const active = selectedBarberId === barber.id;
                    return (
                      <button
                        key={barber.id}
                        type="button"
                        onClick={() => {
                          setSelectedBarberId(barber.id);
                          setSelectedSlot(null);
                        }}
                        className={cn(
                          "flex w-full items-center justify-between rounded-2xl border p-4 text-left transition-colors",
                          active
                            ? "border-[var(--accent-gold)] bg-[var(--accent-gold)]/10"
                            : "border-[var(--border-subtle)] bg-[var(--bg-primary)] hover:border-[var(--border-gold)]"
                        )}
                      >
                        <div className="flex items-center gap-4">
                          <Image
                            src={barber.photo_url || `/images/barbers/${barber.slug}.jpg`}
                            alt={barber.name}
                            width={48}
                            height={48}
                            className="h-12 w-12 rounded-full object-cover border border-[var(--border-gold)]"
                          />
                          <div>
                            <p className="font-display text-xl font-semibold">
                              {barber.name}
                            </p>
                            <p className="text-xs text-[var(--accent-gold)]">
                              {barber.title}
                            </p>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-8 flex justify-between">
                  <ActionButton
                    type="button"
                    variant="ghost"
                    onClick={() => goToStep(1)}
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back
                  </ActionButton>
                  <ActionButton type="button" onClick={() => goToStep(3)}>
                    Pick Date &amp; Time
                    <ArrowRight className="h-4 w-4" />
                  </ActionButton>
                </div>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div
                key="step-3"
                initial={{ opacity: 0, x: reduceMotion ? 0 : direction * 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: reduceMotion ? 0 : direction * -24 }}
                transition={{ duration: MOTION_DURATION.fast, ease: MOTION_EASING.luxury }}
              >
                <h2 className="font-display text-3xl font-semibold">
                  Select Date &amp; Time
                </h2>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  Times shown in {timezone} ({totalDurationMin} min session).
                </p>

                <div className="mt-6">
                  <p className="mb-2 block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    Select Date — Pick any day to view live open slots
                  </p>
                  <div className="max-w-md">
                    <CalendarDatePicker
                      value={selectedDate}
                      minDateStr={todayStr}
                      maxDateStr={maxDateStr}
                      onChange={setSelectedDate}
                    />
                  </div>
                </div>

                <div className="mt-6">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    Available Slots
                  </p>
                  {loadingSlots ? (
                    <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                      {Array.from({ length: 8 }).map((_, idx) => (
                        <div
                          key={idx}
                          className="h-11 animate-pulse rounded-xl bg-[var(--bg-card)]"
                        />
                      ))}
                    </div>
                  ) : slots.length === 0 ? (
                    <div className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-6 text-center text-sm text-[var(--text-secondary)]">
                      <p>
                        No open slots left on this date (considering working hours,
                        breaks, and {SHOP_CONFIG.minNoticeMin / 60}-hour notice).
                      </p>
                      {!waitlistOpen ? (
                        <div className="flex flex-wrap justify-center gap-3">
                          <ActionButton
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setWaitlistOpen(true)}
                          >
                            Join Waitlist for {selectedDate}
                          </ActionButton>
                          <Link
                            href="/contact"
                            className="inline-flex items-center text-xs text-[var(--accent-gold)] underline"
                          >
                            Contact Desk
                          </Link>
                        </div>
                      ) : (
                        <div className="mx-auto max-w-md space-y-2.5 text-left">
                          <input
                            type="text"
                            placeholder="Your Name"
                            value={waitlistName}
                            onChange={(e) => setWaitlistName(e.target.value)}
                            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
                          />
                          <input
                            type="email"
                            placeholder="Email to notify if a slot opens"
                            value={waitlistEmail}
                            onChange={(e) => setWaitlistEmail(e.target.value)}
                            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
                          />
                          <ActionButton
                            type="button"
                            size="sm"
                            disabled={joiningWaitlist}
                            onClick={async () => {
                              setJoiningWaitlist(true);
                              try {
                                const res = await fetch("/api/waitlist", {
                                  method: "POST",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({
                                    contactName: waitlistName,
                                    contactEmail: waitlistEmail,
                                    barberId: selectedBarberId,
                                    preferredDate: selectedDate,
                                    serviceIds: selectedServiceIds,
                                    companyWebsite: honeypot,
                                  }),
                                });
                                if (res.ok) {
                                  pushToast({
                                    type: "success",
                                    title: "Added to waitlist",
                                    description: `We'll notify ${waitlistEmail} if a slot opens.`,
                                  });
                                  setWaitlistOpen(false);
                                } else {
                                  pushToast({
                                    type: "error",
                                    title: "Could not join waitlist",
                                  });
                                }
                              } finally {
                                setJoiningWaitlist(false);
                              }
                            }}
                          >
                            {joiningWaitlist ? "Joining..." : "Notify Me"}
                          </ActionButton>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                      {slots.map((slot) => {
                        const isPicked =
                          selectedSlot?.startsAtUtc === slot.startsAtUtc;
                        return (
                          <motion.button
                            key={slot.startsAtUtc}
                            type="button"
                            whileTap={{ scale: 0.96 }}
                            transition={MOTION_SPRING.tactile}
                            onClick={() => setSelectedSlot(slot)}
                            className={cn(
                              "rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors",
                              isPicked
                                ? "border-[var(--accent-gold)] bg-[var(--accent-gold)] text-[var(--accent-contrast)]"
                                : "border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-primary)] hover:border-[var(--border-gold)]"
                            )}
                          >
                            {slot.label}
                          </motion.button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="mt-8 flex justify-between">
                  <ActionButton
                    type="button"
                    variant="ghost"
                    onClick={() => goToStep(2)}
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back
                  </ActionButton>
                  <ActionButton
                    type="button"
                    disabled={!selectedSlot}
                    onClick={() => goToStep(4)}
                  >
                    Continue to Confirm
                    <ArrowRight className="h-4 w-4" />
                  </ActionButton>
                </div>
              </motion.div>
            )}

            {step === 4 && (
              <motion.div
                key="step-4"
                initial={{ opacity: 0, x: reduceMotion ? 0 : direction * 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: reduceMotion ? 0 : direction * -24 }}
                transition={{ duration: MOTION_DURATION.fast, ease: MOTION_EASING.luxury }}
              >
                <h2 className="font-display text-3xl font-semibold">
                  Confirm Your Booking
                </h2>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  {signedInUser
                    ? `Booking as ${signedInUser.fullName || signedInUser.email}. You'll earn +${totalPoints} pts after completion.`
                    : "Verify your email with a quick 6-digit OTP to confirm your guest booking."}
                </p>

                {/* Honeypot */}
                <div className="hidden" aria-hidden="true">
                  <input
                    type="text"
                    tabIndex={-1}
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                  />
                </div>

                {!signedInUser && (
                  <div className="mt-6 space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-5">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="guest-name"
                          className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
                        >
                          Full Name *
                        </label>
                        <input
                          id="guest-name"
                          type="text"
                          value={guestName}
                          onChange={(e) => setGuestName(e.target.value)}
                          placeholder="Aarav Shah"
                          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm focus:border-[var(--accent-gold)] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="guest-phone"
                          className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
                        >
                          Phone (Optional)
                        </label>
                        <input
                          id="guest-phone"
                          type="tel"
                          value={guestPhone}
                          onChange={(e) => setGuestPhone(e.target.value)}
                          placeholder="+91 98765 43210"
                          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm focus:border-[var(--accent-gold)] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="guest-email"
                        className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
                      >
                        Email for OTP Verification *
                      </label>
                      <div className="flex flex-wrap gap-2">
                        <input
                          id="guest-email"
                          type="email"
                          value={guestEmail}
                          onChange={(e) => setGuestEmail(e.target.value)}
                          placeholder="you@example.com"
                          className="min-w-0 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm focus:border-[var(--accent-gold)] focus:outline-none"
                        />
                        <ActionButton
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={sendingOtp}
                          onClick={handleSendGuestOtp}
                        >
                          <Mail className="h-3.5 w-3.5" />
                          {sendingOtp ? "Sending..." : otpSent ? "Resend OTP" : "Send OTP"}
                        </ActionButton>
                      </div>
                    </div>

                    {otpSent && (
                      <div>
                        <label
                          htmlFor="guest-otp"
                          className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[var(--accent-gold)]"
                        >
                          Enter 6-Digit Email Code *
                        </label>
                        <input
                          id="guest-otp"
                          type="text"
                          maxLength={6}
                          value={guestOtpCode}
                          onChange={(e) => setGuestOtpCode(e.target.value)}
                          placeholder="123456"
                          className="w-44 rounded-xl border border-[var(--border-gold)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-center font-mono text-base tracking-widest focus:outline-none"
                        />
                        {previewOtpHint && (
                          <p className="mt-2 text-xs text-[var(--accent-gold)]">
                            Dev preview OTP (no RESEND_API_KEY set):{" "}
                            <code className="font-bold">{previewOtpHint}</code>
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Coupon + Notes */}
                <div className="mt-6 space-y-4">
                  <div>
                    <label
                      htmlFor="coupon-input"
                      className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
                    >
                      Promo / Coupon Code (Optional)
                    </label>
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <Tag className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[var(--text-muted)]" />
                        <input
                          id="coupon-input"
                          type="text"
                          value={couponCode}
                          onChange={(e) => setCouponCode(e.target.value)}
                          placeholder="ROYAL10"
                          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] py-2.5 pl-10 pr-4 text-sm uppercase focus:border-[var(--accent-gold)] focus:outline-none"
                        />
                      </div>
                      <ActionButton
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleValidateCoupon}
                      >
                        Apply
                      </ActionButton>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="booking-notes"
                      className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
                    >
                      Style Notes (Optional)
                    </label>
                    <textarea
                      id="booking-notes"
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Mid skin fade, keep length on top..."
                      className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-4 py-2.5 text-sm focus:border-[var(--accent-gold)] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="mt-8 flex justify-between">
                  <ActionButton
                    type="button"
                    variant="ghost"
                    onClick={() => goToStep(3)}
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back
                  </ActionButton>
                  <ActionButton
                    type="button"
                    disabled={
                      submitting ||
                      (!signedInUser &&
                        (!guestName.trim() ||
                          !guestEmail.trim() ||
                          guestOtpCode.trim().length !== 6))
                    }
                    onClick={handleConfirmBooking}
                  >
                    {submitting ? "Confirming..." : "Confirm Booking"}
                  </ActionButton>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Live Booking Summary Sidebar */}
      <aside className="lg:col-span-4">
        <div className="sticky top-28 rounded-3xl border border-[var(--border-gold)] bg-[var(--bg-elevated)] p-6">
          <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-4">
            <Scissors className="h-4 w-4 text-[var(--accent-gold)]" />
            <h3 className="font-display text-2xl font-semibold">Booking Summary</h3>
          </div>

          <div className="mt-4 space-y-3 text-sm">
            {selectedServices.length === 0 ? (
              <p className="text-[var(--text-muted)]">No services selected yet.</p>
            ) : (
              selectedServices.map((s) => (
                <div key={s.id} className="flex justify-between gap-2">
                  <span className="text-[var(--text-secondary)]">
                    {s.name} ({s.duration_min}m)
                  </span>
                  <span className="font-medium">{formatCurrency(s.price_inr)}</span>
                </div>
              ))
            )}
          </div>

          <div className="mt-5 space-y-2 border-t border-[var(--border-subtle)] pt-4 text-xs text-[var(--text-secondary)]">
            <div className="flex justify-between">
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-[var(--accent-gold)]" />
                Barber
              </span>
              <span className="font-medium text-[var(--text-primary)]">
                {selectedBarberId
                  ? barbers.find((b) => b.id === selectedBarberId)?.name ?? "Selected"
                  : "Any Available"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-[var(--accent-gold)]" />
                Duration &amp; Slot
              </span>
              <span className="font-medium text-[var(--text-primary)]">
                {totalDurationMin}m{" "}
                {selectedSlot ? `· ${selectedSlot.label}` : ""}
              </span>
            </div>
            {appliedCoupon && (
              <div className="flex justify-between text-[var(--status-success)]">
                <span>Coupon ({appliedCoupon.code})</span>
                <span>-{formatCurrency(appliedCoupon.discountInr)}</span>
              </div>
            )}
          </div>

          <div className="mt-5 flex items-baseline justify-between border-t border-[var(--border-subtle)] pt-4">
            <span className="text-xs uppercase tracking-widest text-[var(--text-secondary)]">
              Pay at Shop
            </span>
            <span className="font-display text-3xl font-bold text-[var(--accent-gold)]">
              {formatCurrency(finalPriceInr)}
            </span>
          </div>

          {signedInUser && totalPoints > 0 && (
            <p className="mt-3 flex items-center gap-1.5 text-xs text-[var(--status-success)]">
              <Sparkles className="h-3.5 w-3.5" />
              Earn +{totalPoints} Royal Points upon completion
            </p>
          )}
        </div>
      </aside>
    </div>
  );
}
