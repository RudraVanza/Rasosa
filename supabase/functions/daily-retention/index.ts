// Supabase Edge Function invoked daily by pg_cron (see 0005_pg_cron_setup.sql).
// Triggers birthday bonuses and 45-day win-back notifications.

Deno.serve(async (req) => {
  const cronSecret = Deno.env.get("CRON_SECRET") ?? "";
  const appUrl = Deno.env.get("NEXT_PUBLIC_APP_URL") ?? "";
  const incoming = req.headers.get("x-cron-secret") ?? "";

  if (!cronSecret || incoming !== cronSecret) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const res = await fetch(`${appUrl}/api/cron/retention`, {
    method: "POST",
    headers: { "x-cron-secret": cronSecret },
  });

  const body = await res.text();
  return new Response(body, {
    status: res.status,
    headers: { "Content-Type": "application/json" },
  });
});
