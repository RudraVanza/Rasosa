import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl =
    process.env.NEXT_PUBLIC_APP_URL ?? "https://royalcutbarbers.in";
  const now = new Date();

  const publicRoutes = [
    { path: "", priority: 1.0 },
    { path: "/book", priority: 0.9 },
    { path: "/services", priority: 0.9 },
    { path: "/barbers", priority: 0.8 },
    { path: "/gallery", priority: 0.8 },
    { path: "/reviews", priority: 0.7 },
    { path: "/about", priority: 0.7 },
    { path: "/contact", priority: 0.7 },
    { path: "/faq", priority: 0.6 },
  ];

  return publicRoutes.map((route) => ({
    url: `${baseUrl}${route.path}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: route.priority,
  }));
}
