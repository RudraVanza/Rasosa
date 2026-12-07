import type { MetadataRoute } from "next";
import { SHOP_CONFIG } from "@/config/shop";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SHOP_CONFIG.name,
    short_name: "Royal Cut",
    description: `${SHOP_CONFIG.tagline} — Book haircuts, beard sculpting, and grooming rituals.`,
    start_url: "/",
    display: "standalone",
    background_color: "#0B0B0C",
    theme_color: "#C89B54",
    icons: [
      {
        src: "/icons/icon-192.svg",
        sizes: "192x192",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.svg",
        sizes: "512x512",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
  };
}
