import { buildLocalBusinessJsonLd } from "@/lib/seo/structured-data";

export function LocalBusinessJsonLd() {
  const baseUrl =
    process.env.NEXT_PUBLIC_APP_URL ?? "https://royalcutbarbers.in";
  const schema = buildLocalBusinessJsonLd(baseUrl);

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
    />
  );
}
