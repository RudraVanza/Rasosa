import { SHOP_CONFIG } from "@/config/shop";

export interface CalendarEventInput {
  id: string;
  title: string;
  description: string;
  startsAtUtc: string;
  endsAtUtc: string;
  location?: string;
}

function toIcsTimestamp(iso: string): string {
  return new Date(iso)
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

export function buildIcsContent(event: CalendarEventInput): string {
  const nowStamp = toIcsTimestamp(new Date().toISOString());
  const startStamp = toIcsTimestamp(event.startsAtUtc);
  const endStamp = toIcsTimestamp(event.endsAtUtc);
  const location = event.location ?? `${SHOP_CONFIG.name}, ${SHOP_CONFIG.address}`;

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Royal Cut Barbers//Booking//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${event.id}@royalcutbarbers.in`,
    `DTSTAMP:${nowStamp}`,
    `DTSTART:${startStamp}`,
    `DTEND:${endStamp}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
    `DESCRIPTION:${escapeIcsText(event.description)}`,
    `LOCATION:${escapeIcsText(location)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

export function buildGoogleCalendarUrl(event: CalendarEventInput): string {
  const startStamp = toIcsTimestamp(event.startsAtUtc);
  const endStamp = toIcsTimestamp(event.endsAtUtc);
  const location = event.location ?? `${SHOP_CONFIG.name}, ${SHOP_CONFIG.address}`;

  const url = new URL("https://calendar.google.com/calendar/render");
  url.searchParams.set("action", "TEMPLATE");
  url.searchParams.set("text", event.title);
  url.searchParams.set("dates", `${startStamp}/${endStamp}`);
  url.searchParams.set("details", event.description);
  url.searchParams.set("location", location);
  return url.toString();
}
