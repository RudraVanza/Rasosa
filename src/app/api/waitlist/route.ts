import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { verifyTurnstileToken } from "@/lib/security/turnstile";

const waitlistSchema = z.object({
  contactName: z.string().trim().min(2).max(80),
  contactEmail: z.string().trim().email(),
  contactPhone: z.string().trim().max(20).optional(),
  barberId: z.string().uuid().nullable().optional(),
  preferredDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  preferredWindow: z.string().trim().max(60).optional(),
  serviceIds: z.array(z.string().uuid()).default([]),
  companyWebsite: z.string().max(0).optional(),
});

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`waitlist:${ip}`, 8, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Too many waitlist requests." }, { status: 429 });
  }

  const body = await request.json();
  const parsed = waitlistSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid waitlist submission." }, { status: 400 });
  }

  if (parsed.data.companyWebsite && parsed.data.companyWebsite.length > 0) {
    return NextResponse.json({ ok: true });
  }

  const turnstile = await verifyTurnstileToken(body.turnstileToken, ip);
  if (!turnstile.ok) {
    return NextResponse.json(
      { error: "Bot verification failed." },
      { status: 400 }
    );
  }

  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY
  ) {
    return NextResponse.json({ ok: true, preview: true }, { status: 201 });
  }

  const session = await getSessionContext();
  const admin = createSupabaseAdminClient();

  const { data, error } = await admin
    .from("waitlist")
    .insert({
      customer_id: session?.userId ?? null,
      contact_name: parsed.data.contactName,
      contact_email: parsed.data.contactEmail,
      contact_phone: parsed.data.contactPhone || null,
      barber_id: parsed.data.barberId ?? null,
      preferred_date: parsed.data.preferredDate,
      preferred_window: parsed.data.preferredWindow ?? "Anytime",
      service_ids: parsed.data.serviceIds,
      status: "waiting",
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true, entry: data }, { status: 201 });
}
