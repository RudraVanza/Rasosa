import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY
  ) {
    return NextResponse.json({ reviews: [], barberRatings: {} });
  }

  const admin = createSupabaseAdminClient();
  const { data } = await admin
    .from("reviews")
    .select("id, barber_id, author_name, rating, comment, created_at")
    .eq("is_approved", true)
    .order("created_at", { ascending: false })
    .limit(50);

  const reviews = data ?? [];
  const agg = new Map<string, { sum: number; count: number }>();
  for (const r of reviews) {
    if (!r.barber_id) continue;
    const cur = agg.get(r.barber_id) ?? { sum: 0, count: 0 };
    cur.sum += r.rating;
    cur.count += 1;
    agg.set(r.barber_id, cur);
  }

  const barberRatings: Record<string, { avg: number; count: number }> = {};
  for (const [barberId, val] of agg.entries()) {
    barberRatings[barberId] = {
      avg: Number((val.sum / val.count).toFixed(1)),
      count: val.count,
    };
  }

  return NextResponse.json({ reviews, barberRatings });
}

const createReviewSchema = z.object({
  appointmentId: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(5).max(800),
});

export async function POST(request: Request) {
  const session = await getSessionContext();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = createReviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid review submission" }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data: appt } = await admin
    .from("appointments")
    .select("id, customer_id, barber_id, status")
    .eq("id", parsed.data.appointmentId)
    .maybeSingle();

  if (!appt || appt.customer_id !== session.userId || appt.status !== "completed") {
    return NextResponse.json(
      { error: "You can only review your own completed visits." },
      { status: 403 }
    );
  }

  const { data, error } = await admin
    .from("reviews")
    .insert({
      appointment_id: appt.id,
      customer_id: session.userId,
      author_name: session.profile?.full_name || "Verified Client",
      barber_id: appt.barber_id,
      rating: parsed.data.rating,
      comment: parsed.data.comment,
      is_approved: false,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true, review: data }, { status: 201 });
}
