import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

const validateSchema = z.object({
  code: z.string().trim().min(2).max(32),
  subtotalInr: z.number().min(0),
  kind: z.enum(["coupon", "gift_card"]).default("coupon"),
});

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`coupon:${ip}`, 15, 60_000);
    if (!limit.allowed) {
      return NextResponse.json({ error: "Too many checks" }, { status: 429 });
    }

    const body = await request.json();
    const parsed = validateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid coupon code" }, { status: 400 });
    }

    const code = parsed.data.code.toUpperCase();

    if (
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      !process.env.SUPABASE_SERVICE_ROLE_KEY
    ) {
      if (code === "ROYAL10" && parsed.data.subtotalInr >= 300) {
        const discountInr = Math.round(parsed.data.subtotalInr * 0.1);
        return NextResponse.json({
          valid: true,
          code,
          discountInr,
          description: "10% off your grooming session",
        });
      }
      return NextResponse.json(
        { valid: false, error: "Invalid or inactive coupon code." },
        { status: 404 }
      );
    }

    const admin = createSupabaseAdminClient();

    if (parsed.data.kind === "gift_card") {
      const { data: gc } = await admin
        .from("gift_cards")
        .select("*")
        .ilike("code", code)
        .eq("is_active", true)
        .maybeSingle();

      if (!gc || gc.remaining_balance_inr <= 0) {
        return NextResponse.json(
          { valid: false, error: "Gift card not found or balance depleted." },
          { status: 404 }
        );
      }
      if (gc.expires_at && new Date(gc.expires_at) <= new Date()) {
        return NextResponse.json(
          { valid: false, error: "Gift card has expired." },
          { status: 400 }
        );
      }

      const discountInr = Math.min(parsed.data.subtotalInr, gc.remaining_balance_inr);
      return NextResponse.json({
        valid: true,
        code: gc.code,
        discountInr,
        description: `Gift card balance: ₹${gc.remaining_balance_inr}`,
      });
    }

    const { data: coupon } = await admin
      .from("coupons")
      .select("*")
      .ilike("code", code)
      .eq("is_active", true)
      .maybeSingle();

    if (!coupon) {
      return NextResponse.json(
        { valid: false, error: "Coupon not found or inactive." },
        { status: 404 }
      );
    }
    if (coupon.expires_at && new Date(coupon.expires_at) <= new Date()) {
      return NextResponse.json(
        { valid: false, error: "This coupon has expired." },
        { status: 400 }
      );
    }
    if (coupon.max_uses && coupon.uses_count >= coupon.max_uses) {
      return NextResponse.json(
        { valid: false, error: "Coupon usage limit reached." },
        { status: 400 }
      );
    }
    if (parsed.data.subtotalInr < coupon.min_spend_inr) {
      return NextResponse.json(
        {
          valid: false,
          error: `Minimum spend of ₹${coupon.min_spend_inr} required.`,
        },
        { status: 400 }
      );
    }

    const discountInr =
      coupon.discount_type === "percent"
        ? Math.min(
            parsed.data.subtotalInr,
            Math.round((parsed.data.subtotalInr * coupon.discount_value) / 100)
          )
        : Math.min(parsed.data.subtotalInr, coupon.discount_value);

    return NextResponse.json({
      valid: true,
      code: coupon.code,
      discountInr,
      description: coupon.description,
    });
  } catch {
    return NextResponse.json({ error: "Could not validate code" }, { status: 400 });
  }
}
