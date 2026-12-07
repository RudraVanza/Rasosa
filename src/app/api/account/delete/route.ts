import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSessionContext } from "@/lib/auth/session";
import { deleteAccountSchema } from "@/lib/validation/auth";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`delete-account:${ip}`, 3, 300_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many attempts. Please wait 5 minutes." },
      { status: 429 }
    );
  }

  const session = await getSessionContext();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = deleteAccountSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Please type "DELETE" to confirm account deletion.' },
      { status: 400 }
    );
  }

  try {
    const supabase = await createSupabaseServerClient();
    const admin = createSupabaseAdminClient();

    // Sign out session cookies first, then erase auth user (cascades profile; preserves anonymized appointment totals)
    await supabase.auth.signOut();
    const { error } = await admin.auth.admin.deleteUser(session.userId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Account deletion requires server configuration.",
      },
      { status: 500 }
    );
  }
}
