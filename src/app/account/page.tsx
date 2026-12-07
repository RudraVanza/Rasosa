import type { Metadata } from "next";
import { requireAuth } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  AccountPortal,
  type LedgerEntryRow,
  type RedemptionItem,
  type RewardItem,
} from "@/components/account/AccountPortal";
import type { Appointment, Barber } from "@/types/database";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "My Account",
  description: "Manage your Royal Cut Barbers profile, loyalty points, and appointments.",
};

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await requireAuth("/account");
  const params = await searchParams;
  const supabase = await createSupabaseServerClient();

  const [
    barbersRes,
    appointmentsRes,
    balanceRes,
    lifetimeRes,
    rewardsRes,
    redemptionsRes,
    ledgerRes,
  ] = await Promise.all([
    supabase
      .from("barbers")
      .select("*")
      .eq("is_active", true)
      .is("deleted_at", null)
      .order("sort_order"),
    supabase
      .from("appointments")
      .select("*")
      .eq("customer_id", session.userId)
      .order("starts_at", { ascending: false })
      .limit(20),
    supabase.rpc("get_points_balance", { p_customer_id: session.userId }),
    supabase.rpc("get_lifetime_points", { p_customer_id: session.userId }),
    supabase.from("rewards").select("*").eq("is_active", true).order("sort_order"),
    supabase
      .from("redemptions")
      .select("*, rewards(title)")
      .eq("customer_id", session.userId)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("points_ledger")
      .select("id, points, reason, created_at")
      .eq("customer_id", session.userId)
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  const fallbackProfile = session.profile ?? {
    id: session.userId,
    role: "customer" as const,
    full_name: "",
    phone: null,
    email: session.email,
    avatar_url: null,
    preferred_barber_id: null,
    birthday: null,
    referral_code: null,
    referred_by: null,
    no_show_count: 0,
    requires_owner_approval: false,
    notification_prefs: {
      email: true,
      whatsapp: false,
      push: true,
      in_app: true,
    },
    deleted_at: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <AccountPortal
        profile={fallbackProfile}
        barbers={(barbersRes.data ?? []) as Barber[]}
        appointments={(appointmentsRes.data ?? []) as Appointment[]}
        pointsBalance={Number(balanceRes.data ?? 0)}
        lifetimePoints={Number(lifetimeRes.data ?? 0)}
        rewards={(rewardsRes.data ?? []) as RewardItem[]}
        redemptions={(redemptionsRes.data ?? []) as RedemptionItem[]}
        ledger={(ledgerRes.data ?? []) as LedgerEntryRow[]}
        unauthorizedNotice={params.error === "unauthorized"}
      />
    </main>
  );
}
