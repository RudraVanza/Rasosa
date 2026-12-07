import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth/api-guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  const guard = await requireApiRole(["owner"]);
  if (!guard.ok) return guard.response;

  const formData = await request.formData();
  const title = String(formData.get("title") ?? "").trim();
  const category = String(formData.get("category") ?? "Haircut").trim();
  const barberId = formData.get("barberId")
    ? String(formData.get("barberId"))
    : null;
  const beforeFile = formData.get("beforeFile") as File | null;
  const afterFile = formData.get("afterFile") as File | null;

  if (!title || !beforeFile || !afterFile) {
    return NextResponse.json(
      { error: "Title, before image, and after image are required." },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdminClient();

  // Ensure public gallery bucket exists
  await admin.storage.createBucket("gallery", { public: true }).catch(() => {});

  const stamp = Date.now();
  const beforePath = `transformations/${stamp}-before-${beforeFile.name.replace(/[^a-zA-Z0-9.-]/g, "_")}`;
  const afterPath = `transformations/${stamp}-after-${afterFile.name.replace(/[^a-zA-Z0-9.-]/g, "_")}`;

  const [upBefore, upAfter] = await Promise.all([
    admin.storage.from("gallery").upload(beforePath, beforeFile, {
      contentType: beforeFile.type || "image/jpeg",
      upsert: false,
    }),
    admin.storage.from("gallery").upload(afterPath, afterFile, {
      contentType: afterFile.type || "image/jpeg",
      upsert: false,
    }),
  ]);

  if (upBefore.error || upAfter.error) {
    return NextResponse.json(
      { error: upBefore.error?.message ?? upAfter.error?.message ?? "Upload failed" },
      { status: 400 }
    );
  }

  const beforeUrl = admin.storage.from("gallery").getPublicUrl(beforePath).data.publicUrl;
  const afterUrl = admin.storage.from("gallery").getPublicUrl(afterPath).data.publicUrl;

  const { data, error } = await admin
    .from("gallery_items")
    .insert({
      title,
      category,
      barber_id: barberId || null,
      before_url: beforeUrl,
      after_url: afterUrl,
      is_published: true,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ item: data }, { status: 201 });
}
