import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiRole } from "@/lib/auth/api-guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  const guard = await requireApiRole(["owner"]);
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim() ?? "";

  const admin = createSupabaseAdminClient();
  let query = admin
    .from("profiles")
    .select("id, full_name, email, phone, role, no_show_count, requires_owner_approval, created_at")
    .eq("role", "customer")
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(100);

  if (q) {
    query = query.or(
      `full_name.ilike.%${q}%,email.ilike.%${q}%,phone.ilike.%${q}%`
    );
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ customers: data ?? [] });
}

const clearApprovalSchema = z.object({
  customerId: z.string().uuid(),
  requiresOwnerApproval: z.boolean(),
});

export async function PATCH(request: Request) {
  const guard = await requireApiRole(["owner"]);
  if (!guard.ok) return guard.response;

  const body = await request.json();
  const parsed = clearApprovalSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { error } = await admin
    .from("profiles")
    .update({ requires_owner_approval: parsed.data.requiresOwnerApproval })
    .eq("id", parsed.data.customerId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
