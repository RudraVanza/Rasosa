import { redirect } from "next/navigation";
import { SHOP_CONFIG } from "@/config/shop";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Profile, UserRole } from "@/types/database";

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

export function isPhoneOtpConfigured(): boolean {
  return (
    SHOP_CONFIG.auth.phoneOtpEnabled ||
    process.env.NEXT_PUBLIC_PHONE_OTP_ENABLED === "true"
  );
}

export async function getSessionContext(): Promise<{
  userId: string;
  email: string | null;
  profile: Profile | null;
} | null> {
  if (!isSupabaseConfigured()) return null;

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .is("deleted_at", null)
    .maybeSingle<Profile>();

  return {
    userId: user.id,
    email: user.email ?? null,
    profile: profile ?? null,
  };
}

export async function requireAuth(nextPath = "/account") {
  const session = await getSessionContext();
  if (!session) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }
  return session;
}

export async function requireRole(
  allowedRoles: UserRole[],
  nextPath = "/account"
) {
  const session = await requireAuth(nextPath);
  const role = session.profile?.role ?? "customer";
  if (!allowedRoles.includes(role)) {
    redirect("/account?error=unauthorized");
  }
  return session;
}

/**
 * Pure helper for checking route access in tests and server guards.
 */
export function hasRequiredRole(
  role: UserRole | null | undefined,
  allowedRoles: UserRole[]
): boolean {
  if (!role) return false;
  return allowedRoles.includes(role);
}
