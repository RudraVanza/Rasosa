import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth/api-guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { customerNoteSchema } from "@/lib/validation/admin";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireApiRole(["owner", "barber"]);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const admin = createSupabaseAdminClient();

  const [notesRes, historyRes] = await Promise.all([
    admin
      .from("customer_notes")
      .select("*")
      .eq("customer_id", id)
      .order("created_at", { ascending: false }),
    admin
      .from("appointments")
      .select("id, starts_at, status, final_price_inr, barbers(name)")
      .eq("customer_id", id)
      .order("starts_at", { ascending: false })
      .limit(15),
  ]);

  return NextResponse.json({
    notes: notesRes.data ?? [],
    history: historyRes.data ?? [],
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireApiRole(["owner", "barber"]);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const body = await request.json();
  const parsed = customerNoteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Note cannot be empty" }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("customer_notes")
    .insert({
      customer_id: id,
      note: parsed.data.note,
      created_by: guard.auth.userId,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ note: data }, { status: 201 });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireApiRole(["owner"]);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const { searchParams } = new URL(request.url);
  const noteId = searchParams.get("noteId");
  if (!noteId) {
    return NextResponse.json({ error: "noteId required" }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { error } = await admin
    .from("customer_notes")
    .delete()
    .eq("id", noteId)
    .eq("customer_id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
