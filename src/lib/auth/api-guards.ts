import { NextResponse } from "next/server";
import { getSessionContext, hasRequiredRole } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { UserRole } from "@/types/database";

export interface ApiAuthContext {
  userId: string;
  role: UserRole;
  barberId: string | null;
}

export async function requireApiRole(
  allowedRoles: UserRole[]
): Promise<{ ok: true; auth: ApiAuthContext } | { ok: false; response: NextResponse }> {
  const session = await getSessionContext();
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const role = session.profile?.role ?? "customer";
  if (!hasRequiredRole(role, allowedRoles)) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }

  let barberId: string | null = null;
  if (role === "barber") {
    const admin = createSupabaseAdminClient();
    const { data: b } = await admin
      .from("barbers")
      .select("id")
      .eq("profile_id", session.userId)
      .is("deleted_at", null)
      .maybeSingle();
    barberId = b?.id ?? null;
  }

  return {
    ok: true,
    auth: { userId: session.userId, role, barberId },
  };
}
