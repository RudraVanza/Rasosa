import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiRole } from "@/lib/auth/api-guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const couponSchema = z.object({
  code: z.string().trim().min(3).max(32),
  description: z.string().trim().max(200).default(""),
  discount_type: z.enum(["percent", "flat"]),
  discount_value: z.number().int().min(1),
  min_spend_inr: z.number().int().min(0).default(0),
  max_uses: z.number().int().min(1).nullable().optional(),
  expires_at: z.string().datetime().nullable().optional(),
});

const giftCardSchema = z.object({
  code: z.string().trim().min(4).max(32),
  initial_balance_inr: z.number().int().min(50).max(100_000),
  recipient_email: z.string().trim().email().nullable().optional(),
});

export async function GET() {
  const guard = await requireApiRole(["owner"]);
  if (!guard.ok) return guard.response;

  const admin = createSupabaseAdminClient();
  const [waitlist, reviews, coupons, giftCards, gallery] = await Promise.all([
    admin.from("waitlist").select("*").order("created_at", { ascending: false }).limit(50),
    admin.from("reviews").select("*, barbers(name)").order("created_at", { ascending: false }).limit(50),
    admin.from("coupons").select("*").order("created_at", { ascending: false }),
    admin.from("gift_cards").select("*").order("created_at", { ascending: false }),
    admin.from("gallery_items").select("*").order("created_at", { ascending: false }),
  ]);

  return NextResponse.json({
    waitlist: waitlist.data ?? [],
    reviews: reviews.data ?? [],
    coupons: coupons.data ?? [],
    giftCards: giftCards.data ?? [],
    gallery: gallery.data ?? [],
  });
}

export async function POST(request: Request) {
  const guard = await requireApiRole(["owner"]);
  if (!guard.ok) return guard.response;

  const body = await request.json();
  const admin = createSupabaseAdminClient();

  if (body.kind === "coupon") {
    const parsed = couponSchema.safeParse(body.payload);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid coupon details" }, { status: 400 });
    }
    const { data, error } = await admin
      .from("coupons")
      .insert({
        ...parsed.data,
        code: parsed.data.code.toUpperCase(),
        is_active: true,
      })
      .select("*")
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ coupon: data });
  }

  if (body.kind === "gift_card") {
    const parsed = giftCardSchema.safeParse(body.payload);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid gift card details" }, { status: 400 });
    }
    const { data, error } = await admin
      .from("gift_cards")
      .insert({
        code: parsed.data.code.toUpperCase(),
        initial_balance_inr: parsed.data.initial_balance_inr,
        remaining_balance_inr: parsed.data.initial_balance_inr,
        recipient_email: parsed.data.recipient_email ?? null,
        created_by: guard.auth.userId,
        is_active: true,
      })
      .select("*")
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ giftCard: data });
  }

  return NextResponse.json({ error: "Unsupported kind" }, { status: 400 });
}

export async function PATCH(request: Request) {
  const guard = await requireApiRole(["owner"]);
  if (!guard.ok) return guard.response;

  const body = await request.json();
  const admin = createSupabaseAdminClient();

  if (body.kind === "review") {
    const { error } = await admin
      .from("reviews")
      .update({ is_approved: Boolean(body.isApproved) })
      .eq("id", body.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  if (body.kind === "coupon_toggle") {
    const { error } = await admin
      .from("coupons")
      .update({ is_active: Boolean(body.isActive) })
      .eq("id", body.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  if (body.kind === "gallery_toggle") {
    const { error } = await admin
      .from("gallery_items")
      .update({ is_published: Boolean(body.isPublished) })
      .eq("id", body.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unsupported patch" }, { status: 400 });
}
