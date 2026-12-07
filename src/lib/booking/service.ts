import { SHOP_CONFIG } from "@/config/shop";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  generateAvailableSlots,
  intervalsOverlap,
  type AvailableSlot,
  type BarberDaySchedule,
} from "./slots";
import {
  addDaysToDateString,
  utcToZonedParts,
  zonedWallTimeToUtc,
} from "./timezone";
import { hashManageToken, isWithinModificationCutoff } from "./tokens";
import type { AppointmentStatus, Barber, Service } from "@/types/database";

export interface CatalogData {
  services: Service[];
  barbers: Barber[];
  settings: {
    timezone: string;
    slotIntervalMin: number;
    bookingWindowDays: number | null;
    minNoticeMin: number;
    cancelCutoffMin: number;
    guestVerificationMethod: string;
    phoneOtpEnabled: boolean;
  };
  source: "supabase" | "config_preview";
}

interface PreviewAppointment {
  id: string;
  barberId: string;
  barberName: string;
  customerId: string | null;
  guestName: string | null;
  guestEmail: string | null;
  startsAtUtc: string;
  endsAtUtc: string;
  status: AppointmentStatus;
  totalDurationMin: number;
  finalPriceInr: number;
  pointsSuggested: number;
  serviceNames: string[];
  manageTokenHash: string;
}

const previewAppointments: PreviewAppointment[] = [];

function hasSupabaseServerEnv(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.SUPABASE_SERVICE_ROLE_KEY
  );
}

export async function getBookingCatalog(): Promise<CatalogData> {
  if (!hasSupabaseServerEnv()) {
    return {
      services: SHOP_CONFIG.services.map((s, idx) => ({
        id: `preview-svc-${s.slug}`,
        slug: s.slug,
        name: s.name,
        category: s.category,
        description: s.description,
        duration_min: s.durationMin,
        price_inr: s.priceInr,
        points_earned: s.pointsEarned,
        is_active: true,
        sort_order: idx + 1,
        deleted_at: null,
      })),
      barbers: SHOP_CONFIG.barbers.map((b, idx) => ({
        id: `preview-barber-${b.slug}`,
        profile_id: null,
        slug: b.slug,
        name: b.name,
        title: b.title,
        bio: b.bio,
        specialties: [...b.specialties],
        photo_url: `/images/barbers/${b.slug}.jpg`,
        is_active: true,
        sort_order: idx + 1,
        deleted_at: null,
      })),
      settings: {
        timezone: SHOP_CONFIG.timezone,
        slotIntervalMin: SHOP_CONFIG.slotIntervalMin,
        bookingWindowDays: SHOP_CONFIG.bookingWindowDays,
        minNoticeMin: SHOP_CONFIG.minNoticeMin,
        cancelCutoffMin: SHOP_CONFIG.cancelCutoffMin,
        guestVerificationMethod: SHOP_CONFIG.auth.guestVerificationDefault,
        phoneOtpEnabled: SHOP_CONFIG.auth.phoneOtpEnabled,
      },
      source: "config_preview",
    };
  }

  const admin = createSupabaseAdminClient();
  const [servicesRes, barbersRes, settingsRes] = await Promise.all([
    admin
      .from("services")
      .select("*")
      .eq("is_active", true)
      .is("deleted_at", null)
      .order("sort_order"),
    admin
      .from("barbers")
      .select("*")
      .eq("is_active", true)
      .is("deleted_at", null)
      .order("sort_order"),
    admin.from("shop_settings").select("*").eq("id", 1).maybeSingle(),
  ]);

  const s = settingsRes.data;
  return {
    services: (servicesRes.data ?? []) as Service[],
    barbers: (barbersRes.data ?? []) as Barber[],
    settings: {
      timezone: s?.timezone ?? SHOP_CONFIG.timezone,
      slotIntervalMin: s?.slot_interval_min ?? SHOP_CONFIG.slotIntervalMin,
      bookingWindowDays: SHOP_CONFIG.bookingWindowDays,
      minNoticeMin: s?.min_notice_min ?? SHOP_CONFIG.minNoticeMin,
      cancelCutoffMin: s?.cancel_cutoff_min ?? SHOP_CONFIG.cancelCutoffMin,
      guestVerificationMethod:
        s?.guest_verification_method ?? SHOP_CONFIG.auth.guestVerificationDefault,
      phoneOtpEnabled: s?.phone_otp_enabled ?? SHOP_CONFIG.auth.phoneOtpEnabled,
    },
    source: "supabase",
  };
}

export async function getDayAvailability(params: {
  dateStr: string;
  serviceIds: string[];
  barberId: string | null;
  now?: Date;
}): Promise<{
  slots: AvailableSlot[];
  totalDurationMin: number;
  subtotalInr: number;
  pointsSuggested: number;
}> {
  const catalog = await getBookingCatalog();
  const selectedServices = catalog.services.filter((s) =>
    params.serviceIds.includes(s.id)
  );
  if (selectedServices.length !== params.serviceIds.length) {
    throw new Error("One or more selected services are unavailable.");
  }

  const totalDurationMin = selectedServices.reduce(
    (sum, s) => sum + s.duration_min,
    0
  );
  const subtotalInr = selectedServices.reduce((sum, s) => sum + s.price_inr, 0);
  const pointsSuggested = selectedServices.reduce(
    (sum, s) => sum + s.points_earned,
    0
  );

  const tz = catalog.settings.timezone;
  const dayStartUtc = zonedWallTimeToUtc(params.dateStr, "00:00", tz);
  const nextDayStr = addDaysToDateString(params.dateStr, 1);
  const dayEndUtc = zonedWallTimeToUtc(nextDayStr, "00:00", tz);
  const dow = utcToZonedParts(zonedWallTimeToUtc(params.dateStr, "12:00", tz), tz)
    .dayOfWeek;

  if (!hasSupabaseServerEnv()) {
    const defaultDay = SHOP_CONFIG.workingHours.find((w) => w.dayOfWeek === dow)!;
    const candidateBarbers = catalog.barbers.filter(
      (b) => !params.barberId || b.id === params.barberId
    );

    const schedules: BarberDaySchedule[] = candidateBarbers.map((b) => ({
      barberId: b.id,
      barberName: b.name,
      workingHours: {
        openTime: defaultDay.openTime,
        closeTime: defaultDay.closeTime,
        breakStart: defaultDay.breakStart,
        breakEnd: defaultDay.breakEnd,
        isClosed: defaultDay.isClosed,
      },
      timeOff: [],
      bookedAppointments: previewAppointments
        .filter(
          (a) =>
            a.barberId === b.id &&
            (a.status === "confirmed" || a.status === "pending") &&
            intervalsOverlap(
              new Date(a.startsAtUtc).getTime(),
              new Date(a.endsAtUtc).getTime(),
              dayStartUtc.getTime(),
              dayEndUtc.getTime()
            )
        )
        .map((a) => ({ startsAt: a.startsAtUtc, endsAt: a.endsAtUtc })),
    }));

    const slots = generateAvailableSlots({
      dateStr: params.dateStr,
      totalDurationMin,
      slotIntervalMin: catalog.settings.slotIntervalMin,
      minNoticeMin: catalog.settings.minNoticeMin,
      bookingWindowDays: catalog.settings.bookingWindowDays,
      timezone: tz,
      now: params.now,
      barbers: schedules,
    });

    return { slots, totalDurationMin, subtotalInr, pointsSuggested };
  }

  const admin = createSupabaseAdminClient();
  const [barberServicesRes, workingHoursRes, timeOffRes, appointmentsRes] =
    await Promise.all([
      admin
        .from("barber_services")
        .select("barber_id, service_id")
        .in("service_id", params.serviceIds),
      admin.from("working_hours").select("*").eq("day_of_week", dow),
      admin
        .from("time_off")
        .select("barber_id, starts_at, ends_at")
        .lt("starts_at", dayEndUtc.toISOString())
        .gt("ends_at", dayStartUtc.toISOString()),
      admin
        .from("appointments")
        .select("barber_id, starts_at, ends_at")
        .in("status", ["pending", "confirmed"])
        .lt("starts_at", dayEndUtc.toISOString())
        .gt("ends_at", dayStartUtc.toISOString()),
    ]);

  // Filter barbers capable of performing ALL selected services
  const capabilityCount = new Map<string, number>();
  for (const row of barberServicesRes.data ?? []) {
    capabilityCount.set(
      row.barber_id,
      (capabilityCount.get(row.barber_id) ?? 0) + 1
    );
  }

  const candidateBarbers = catalog.barbers.filter(
    (b) =>
      (!params.barberId || b.id === params.barberId) &&
      (capabilityCount.get(b.id) ?? 0) === params.serviceIds.length
  );

  const whRows = workingHoursRes.data ?? [];
  const shopDefaultWh = whRows.find((w) => w.barber_id === null);

  const schedules: BarberDaySchedule[] = candidateBarbers.map((b) => {
    const wh = whRows.find((w) => w.barber_id === b.id) ?? shopDefaultWh;
    return {
      barberId: b.id,
      barberName: b.name,
      workingHours: wh
        ? {
            openTime: String(wh.open_time).slice(0, 5),
            closeTime: String(wh.close_time).slice(0, 5),
            breakStart: wh.break_start ? String(wh.break_start).slice(0, 5) : null,
            breakEnd: wh.break_end ? String(wh.break_end).slice(0, 5) : null,
            isClosed: Boolean(wh.is_closed),
          }
        : null,
      timeOff: (timeOffRes.data ?? [])
        .filter((t) => t.barber_id === null || t.barber_id === b.id)
        .map((t) => ({ startsAt: t.starts_at, endsAt: t.ends_at })),
      bookedAppointments: (appointmentsRes.data ?? [])
        .filter((a) => a.barber_id === b.id)
        .map((a) => ({ startsAt: a.starts_at, endsAt: a.ends_at })),
    };
  });

  const slots = generateAvailableSlots({
    dateStr: params.dateStr,
    totalDurationMin,
    slotIntervalMin: catalog.settings.slotIntervalMin,
    minNoticeMin: catalog.settings.minNoticeMin,
    bookingWindowDays: catalog.settings.bookingWindowDays,
    timezone: tz,
    now: params.now,
    barbers: schedules,
  });

  return { slots, totalDurationMin, subtotalInr, pointsSuggested };
}

export interface BookAppointmentResult {
  appointmentId: string;
  assignedBarberId: string;
  assignedBarberName: string;
  status: AppointmentStatus;
  startsAtUtc: string;
  endsAtUtc: string;
  finalPriceInr: number;
  pointsSuggested: number;
  serviceNames: string[];
}

export async function createAtomicBooking(input: {
  customerId: string | null;
  guestName: string | null;
  guestPhone: string | null;
  guestEmail: string | null;
  barberId: string | null;
  serviceIds: string[];
  startsAtUtc: string;
  couponCode?: string;
  giftCardCode?: string;
  notes?: string;
  manageTokenHash: string;
  source?: "web" | "walk_in" | "phone";
}): Promise<BookAppointmentResult> {
  const catalog = await getBookingCatalog();
  const selectedServices = catalog.services.filter((s) =>
    input.serviceIds.includes(s.id)
  );
  if (selectedServices.length !== input.serviceIds.length) {
    throw new Error("INVALID_OR_INACTIVE_SERVICE");
  }

  if (!hasSupabaseServerEnv()) {
    const totalDuration = selectedServices.reduce(
      (sum, s) => sum + s.duration_min,
      0
    );
    const subtotal = selectedServices.reduce((sum, s) => sum + s.price_inr, 0);
    const pointsSuggested = input.customerId
      ? selectedServices.reduce((sum, s) => sum + s.points_earned, 0)
      : 0;
    const startMs = new Date(input.startsAtUtc).getTime();
    const endMs = startMs + totalDuration * 60_000;
    const endsAtUtc = new Date(endMs).toISOString();

    const candidates = catalog.barbers.filter(
      (b) => !input.barberId || b.id === input.barberId
    );
    const freeBarber = candidates.find(
      (b) =>
        !previewAppointments.some(
          (a) =>
            a.barberId === b.id &&
            (a.status === "confirmed" || a.status === "pending") &&
            intervalsOverlap(
              startMs,
              endMs,
              new Date(a.startsAtUtc).getTime(),
              new Date(a.endsAtUtc).getTime()
            )
        )
    );

    if (!freeBarber) {
      throw new Error("SLOT_TAKEN");
    }

    const id = crypto.randomUUID();
    previewAppointments.push({
      id,
      barberId: freeBarber.id,
      barberName: freeBarber.name,
      customerId: input.customerId,
      guestName: input.guestName,
      guestEmail: input.guestEmail,
      startsAtUtc: input.startsAtUtc,
      endsAtUtc,
      status: "confirmed",
      totalDurationMin: totalDuration,
      finalPriceInr: subtotal,
      pointsSuggested,
      serviceNames: selectedServices.map((s) => s.name),
      manageTokenHash: input.manageTokenHash,
    });

    return {
      appointmentId: id,
      assignedBarberId: freeBarber.id,
      assignedBarberName: freeBarber.name,
      status: "confirmed",
      startsAtUtc: input.startsAtUtc,
      endsAtUtc,
      finalPriceInr: subtotal,
      pointsSuggested,
      serviceNames: selectedServices.map((s) => s.name),
    };
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.rpc("book_appointment", {
    p_customer_id: input.customerId,
    p_guest_name: input.guestName,
    p_guest_phone: input.guestPhone,
    p_guest_email: input.guestEmail,
    p_barber_id: input.barberId,
    p_service_ids: input.serviceIds,
    p_starts_at: input.startsAtUtc,
    p_coupon_code: input.couponCode ?? null,
    p_gift_card_code: input.giftCardCode ?? null,
    p_source: input.source ?? "web",
    p_manage_token_hash: input.manageTokenHash,
    p_notes: input.notes ?? null,
  });

  if (error) {
    if (error.message.includes("SLOT_TAKEN") || error.code === "23P01") {
      throw new Error("SLOT_TAKEN");
    }
    throw new Error(error.message);
  }

  const row = Array.isArray(data) ? data[0] : data;
  const assignedBarber = catalog.barbers.find(
    (b) => b.id === row.assigned_barber_id
  );

  return {
    appointmentId: row.appointment_id,
    assignedBarberId: row.assigned_barber_id,
    assignedBarberName: assignedBarber?.name ?? "Master Barber",
    status: row.status,
    startsAtUtc: row.starts_at,
    endsAtUtc: row.ends_at,
    finalPriceInr: row.final_price_inr,
    pointsSuggested: row.points_suggested,
    serviceNames: selectedServices.map((s) => s.name),
  };
}

export interface ManagedAppointmentDetails {
  id: string;
  barberId: string;
  barberName: string;
  startsAtUtc: string;
  endsAtUtc: string;
  status: AppointmentStatus;
  totalDurationMin: number;
  finalPriceInr: number;
  serviceIds: string[];
  serviceNames: string[];
  canModify: boolean;
  cancelCutoffMin: number;
  timezone: string;
}

export async function getManagedAppointment(
  rawToken: string
): Promise<ManagedAppointmentDetails | null> {
  const tokenHash = hashManageToken(rawToken);
  const catalog = await getBookingCatalog();

  if (!hasSupabaseServerEnv()) {
    const found = previewAppointments.find(
      (a) => a.manageTokenHash === tokenHash
    );
    if (!found) return null;
    return {
      id: found.id,
      barberId: found.barberId,
      barberName: found.barberName,
      startsAtUtc: found.startsAtUtc,
      endsAtUtc: found.endsAtUtc,
      status: found.status,
      totalDurationMin: found.totalDurationMin,
      finalPriceInr: found.finalPriceInr,
      serviceIds: [],
      serviceNames: found.serviceNames,
      canModify:
        (found.status === "confirmed" || found.status === "pending") &&
        isWithinModificationCutoff(
          found.startsAtUtc,
          catalog.settings.cancelCutoffMin
        ),
      cancelCutoffMin: catalog.settings.cancelCutoffMin,
      timezone: catalog.settings.timezone,
    };
  }

  const admin = createSupabaseAdminClient();
  const { data: appt } = await admin
    .from("appointments")
    .select(
      "id, barber_id, starts_at, ends_at, status, total_duration_min, final_price_inr, appointment_services(service_id, service_name)"
    )
    .eq("manage_token_hash", tokenHash)
    .maybeSingle();

  if (!appt) return null;
  const barber = catalog.barbers.find((b) => b.id === appt.barber_id);
  const svcRows =
    (appt.appointment_services as { service_id: string; service_name: string }[]) ??
    [];

  return {
    id: appt.id,
    barberId: appt.barber_id,
    barberName: barber?.name ?? "Barber",
    startsAtUtc: appt.starts_at,
    endsAtUtc: appt.ends_at,
    status: appt.status,
    totalDurationMin: appt.total_duration_min,
    finalPriceInr: appt.final_price_inr,
    serviceIds: svcRows.map((s) => s.service_id),
    serviceNames: svcRows.map((s) => s.service_name),
    canModify:
      (appt.status === "confirmed" || appt.status === "pending") &&
      isWithinModificationCutoff(
        appt.starts_at,
        catalog.settings.cancelCutoffMin
      ),
    cancelCutoffMin: catalog.settings.cancelCutoffMin,
    timezone: catalog.settings.timezone,
  };
}

export async function cancelManagedAppointment(
  rawToken: string,
  reason?: string
): Promise<{ ok: boolean; error?: string }> {
  const details = await getManagedAppointment(rawToken);
  if (!details) return { ok: false, error: "Booking not found." };
  if (!details.canModify) {
    return {
      ok: false,
      error: `Changes are locked within ${details.cancelCutoffMin / 60} hours of the appointment.`,
    };
  }

  const tokenHash = hashManageToken(rawToken);
  if (!hasSupabaseServerEnv()) {
    const found = previewAppointments.find(
      (a) => a.manageTokenHash === tokenHash
    );
    if (!found) return { ok: false, error: "Booking not found." };
    found.status = "cancelled";
    return { ok: true };
  }

  const admin = createSupabaseAdminClient();
  const { error } = await admin
    .from("appointments")
    .update({
      status: "cancelled",
      cancelled_at: new Date().toISOString(),
      cancel_reason: reason ?? "Cancelled by customer link",
    })
    .eq("id", details.id);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function rescheduleManagedAppointment(
  rawToken: string,
  newStartsAtUtc: string
): Promise<{ ok: boolean; error?: string; status?: number }> {
  const details = await getManagedAppointment(rawToken);
  if (!details) return { ok: false, error: "Booking not found.", status: 404 };
  if (!details.canModify) {
    return {
      ok: false,
      error: `Rescheduling is locked within ${details.cancelCutoffMin / 60} hours of your appointment.`,
      status: 403,
    };
  }

  const newStartMs = new Date(newStartsAtUtc).getTime();
  const newEndUtc = new Date(
    newStartMs + details.totalDurationMin * 60_000
  ).toISOString();
  const tokenHash = hashManageToken(rawToken);

  if (!hasSupabaseServerEnv()) {
    const found = previewAppointments.find(
      (a) => a.manageTokenHash === tokenHash
    );
    if (!found) return { ok: false, error: "Booking not found.", status: 404 };
    const conflict = previewAppointments.some(
      (a) =>
        a.id !== found.id &&
        a.barberId === found.barberId &&
        (a.status === "confirmed" || a.status === "pending") &&
        intervalsOverlap(
          newStartMs,
          new Date(newEndUtc).getTime(),
          new Date(a.startsAtUtc).getTime(),
          new Date(a.endsAtUtc).getTime()
        )
    );
    if (conflict) {
      return {
        ok: false,
        error: "That slot was just booked by someone else. Please pick another time.",
        status: 409,
      };
    }
    found.startsAtUtc = newStartsAtUtc;
    found.endsAtUtc = newEndUtc;
    return { ok: true };
  }

  const admin = createSupabaseAdminClient();
  const { error } = await admin
    .from("appointments")
    .update({
      starts_at: newStartsAtUtc,
      ends_at: newEndUtc,
    })
    .eq("id", details.id);

  if (error) {
    if (error.code === "23P01") {
      return {
        ok: false,
        error: "That slot was just booked by someone else. Please pick another time.",
        status: 409,
      };
    }
    return { ok: false, error: error.message, status: 400 };
  }

  return { ok: true };
}
