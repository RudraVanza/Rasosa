import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  CRAFT_STEPS,
  FAQ_ITEMS,
  GALLERY_PAIRS,
  PUBLIC_BARBERS,
  PUBLIC_REVIEWS,
  PUBLIC_SERVICES,
} from "@/data/public-catalog";
import { contactInquirySchema } from "@/lib/validation/contact";

describe("Phase 2: Public Catalog & Asset Integrity", () => {
  it("provides all barbers, services, craft steps, gallery pairs, reviews, and FAQs", () => {
    expect(PUBLIC_SERVICES).toHaveLength(8);
    expect(PUBLIC_BARBERS).toHaveLength(3);
    expect(CRAFT_STEPS).toHaveLength(4);
    expect(GALLERY_PAIRS).toHaveLength(4);
    expect(PUBLIC_REVIEWS.length).toBeGreaterThanOrEqual(5);
    expect(FAQ_ITEMS.length).toBeGreaterThanOrEqual(5);
  });

  it("ensures all local barber & gallery SVG assets exist in public/", () => {
    const publicDir = path.resolve(process.cwd(), "public");

    for (const barber of PUBLIC_BARBERS) {
      const filePath = path.join(publicDir, barber.photoUrl);
      expect(fs.existsSync(filePath)).toBe(true);
    }

    for (const pair of GALLERY_PAIRS) {
      expect(fs.existsSync(path.join(publicDir, pair.beforeUrl))).toBe(true);
      expect(fs.existsSync(path.join(publicDir, pair.afterUrl))).toBe(true);
    }
  });
});

describe("Phase 2: Contact Form Validation & Honeypot", () => {
  it("accepts a valid inquiry with an empty honeypot", () => {
    const parsed = contactInquirySchema.safeParse({
      name: "Aarav Shah",
      email: "aarav@example.com",
      phone: "+91 98765 43210",
      subject: "Groom Package Inquiry",
      message: "Looking to book for 3 groomsmen next Saturday morning.",
      companyWebsite: "",
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects bot submissions when honeypot is populated or message is too short", () => {
    const bot = contactInquirySchema.safeParse({
      name: "Bot",
      email: "bot@spam.example",
      subject: "Hi",
      message: "Buy cheap clicks now!",
      companyWebsite: "https://spam.example",
    });
    expect(bot.success).toBe(false);
  });
});
