import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const nextParam = searchParams.get("next") ?? "/account";
  const safeNext = nextParam.startsWith("/") ? nextParam : "/account";
  const referralCode = searchParams.get("ref")?.trim().toUpperCase();

  if (code) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error && data.user) {
      // Optional referral linking on first sign-in if ?ref=RCB-XXXXXX was supplied
      if (referralCode && process.env.SUPABASE_SERVICE_ROLE_KEY) {
        try {
          const admin = createSupabaseAdminClient();
          const { data: referrer } = await admin
            .from("profiles")
            .select("id")
            .eq("referral_code", referralCode)
            .neq("id", data.user.id)
            .maybeSingle();

          if (referrer) {
            await admin
              .from("profiles")
              .update({ referred_by: referrer.id })
              .eq("id", data.user.id)
              .is("referred_by", null);

            await admin.from("referrals").upsert(
              {
                referrer_id: referrer.id,
                referee_id: data.user.id,
                code_used: referralCode,
                status: "pending",
              },
              { onConflict: "referee_id", ignoreDuplicates: true }
            );
          }
        } catch {
          // Non-blocking: never fail login if referral linking fails
        }
      }

      return NextResponse.redirect(`${origin}${safeNext}`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
}
