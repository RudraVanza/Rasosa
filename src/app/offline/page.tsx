import Link from "next/link";
import { WifiOff } from "lucide-react";
import { SHOP_CONFIG } from "@/config/shop";

export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-lg flex-col items-center justify-center px-6 py-20 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-full border border-[var(--border-gold)] bg-[var(--bg-elevated)] text-[var(--accent-gold)]">
        <WifiOff className="h-7 w-7" />
      </span>
      <h1 className="font-display mt-6 text-4xl font-bold text-[var(--text-primary)]">
        You&apos;re Offline
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
        Reconnect to view live slot availability at {SHOP_CONFIG.name}, or call us directly at{" "}
        <a
          href={`tel:${SHOP_CONFIG.phone.replace(/\s+/g, "")}`}
          className="font-semibold text-[var(--accent-gold)] underline"
        >
          {SHOP_CONFIG.phone}
        </a>
        .
      </p>
      <Link
        href="/"
        className="mt-8 rounded-full border border-[var(--border-gold)] px-6 py-2.5 text-xs font-semibold uppercase tracking-widest text-[var(--accent-gold)]"
      >
        Retry Home
      </Link>
    </main>
  );
}
