import { afterEach, describe, expect, it, vi } from "vitest";
import sitemap from "@/app/sitemap";
import robots from "@/app/robots";
import { buildLocalBusinessJsonLd } from "@/lib/seo/structured-data";
import { verifyTurnstileToken } from "@/lib/security/turnstile";

describe("Phase 9: SEO (Sitemap, Robots, JSON-LD)", () => {
  it("generates sitemap entries for all public pages", () => {
    const entries = sitemap();
    const urls = entries.map((e) => e.url);
    expect(urls.some((u) => u.endsWith("/book"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/services"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/barbers"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/gallery"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/contact"))).toBe(true);
  });

  it("blocks private portals and APIs in robots.txt", () => {
    const config = robots();
    const rule = Array.isArray(config.rules) ? config.rules[0] : config.rules;
    expect(rule.disallow).toEqual(
      expect.arrayContaining(["/admin", "/barber", "/account", "/api/", "/manage/"])
    );
  });

  it("builds valid BarberShop JSON-LD structured data", () => {
    const ld = buildLocalBusinessJsonLd("https://royalcutbarbers.in");
    expect(ld["@type"]).toBe("BarberShop");
    expect(ld.name).toBe("Royal Cut Barbers");
    expect(ld.hasOfferCatalog.itemListElement).toHaveLength(8);
  });
});

describe("Phase 9: Turnstile Bot Guard", () => {
  afterEach(() => {
    delete process.env.TURNSTILE_SECRET_KEY;
    vi.restoreAllMocks();
  });

  it("passes gracefully when TURNSTILE_SECRET_KEY is not configured", async () => {
    delete process.env.TURNSTILE_SECRET_KEY;
    const res = await verifyTurnstileToken(undefined);
    expect(res).toEqual({ ok: true, skipped: true });
  });

  it("verifies token via siteverify when TURNSTILE_SECRET_KEY is configured", async () => {
    process.env.TURNSTILE_SECRET_KEY = "test-secret";

    const missing = await verifyTurnstileToken("");
    expect(missing.ok).toBe(false);

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ success: true }),
      })
    );
    const valid = await verifyTurnstileToken("valid-token", "1.2.3.4");
    expect(valid.ok).toBe(true);
  });
});
