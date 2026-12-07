import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl =
    process.env.NEXT_PUBLIC_APP_URL ?? "https://royalcutbarbers.in";

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/barber", "/account", "/api/", "/manage/"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
