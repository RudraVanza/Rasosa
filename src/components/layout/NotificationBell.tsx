"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, BellRing, CheckCheck } from "lucide-react";
import { MOTION_DURATION, MOTION_EASING } from "@/config/motion";
import { useToast } from "@/components/ui/ToastProvider";

interface InAppNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  metadata?: { url?: string };
  read_at: string | null;
  created_at: string;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function NotificationBell() {
  const { pushToast } = useToast();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<InAppNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [pushSupported, setPushSupported] = useState(false);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications");
      if (!res.ok) return;
      const data = await res.json();
      setItems(data.notifications ?? []);
      setUnread(data.unreadCount ?? 0);
    } catch {
      // Ignore network hiccup
    }
  }, []);

  useEffect(() => {
    loadNotifications();
    setPushSupported(
      typeof window !== "undefined" &&
        "serviceWorker" in navigator &&
        "PushManager" in window &&
        Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY)
    );
  }, [loadNotifications]);

  const markAllRead = async () => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    });
    setUnread(0);
    setItems((prev) =>
      prev.map((n) => ({ ...n, read_at: n.read_at ?? new Date().toISOString() }))
    );
  };

  const enableWebPush = async () => {
    const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!publicKey) return;
    try {
      const reg = await navigator.serviceWorker.register("/sw.js");
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        pushToast({ type: "info", title: "Browser notifications blocked" });
        return;
      }
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
      });
      const json = sub.toJSON();
      await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: json.endpoint,
          keys: json.keys,
        }),
      });
      pushToast({ type: "success", title: "Browser push alerts enabled" });
    } catch {
      pushToast({ type: "error", title: "Could not enable push alerts" });
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          if (!open) loadNotifications();
        }}
        aria-label="Open notifications"
        className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-gold)] hover:text-[var(--accent-gold)]"
      >
        <Bell className="h-4 w-4" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent-gold)] px-1 text-[10px] font-bold text-[var(--accent-contrast)]">
            {unread}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: MOTION_DURATION.fast, ease: MOTION_EASING.luxury }}
            className="absolute right-0 mt-3 w-80 rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-elevated)] p-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2.5">
              <span className="text-xs font-semibold uppercase tracking-widest text-[var(--accent-gold)]">
                Notifications
              </span>
              {unread > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="inline-flex items-center gap-1 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Mark read
                </button>
              )}
            </div>

            <div className="mt-2 max-h-72 divide-y divide-[var(--border-subtle)] overflow-y-auto">
              {items.length === 0 ? (
                <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                  All caught up.
                </p>
              ) : (
                items.map((n) => (
                  <Link
                    key={n.id}
                    href={n.metadata?.url ?? "/account"}
                    onClick={() => setOpen(false)}
                    className="block py-2.5 text-xs hover:opacity-85"
                  >
                    <p
                      className={
                        n.read_at
                          ? "font-medium text-[var(--text-secondary)]"
                          : "font-semibold text-[var(--text-primary)]"
                      }
                    >
                      {n.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                      {n.body}
                    </p>
                  </Link>
                ))
              )}
            </div>

            {pushSupported && (
              <button
                type="button"
                onClick={enableWebPush}
                className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border-gold)] py-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-gold)] hover:bg-[var(--accent-gold)]/10"
              >
                <BellRing className="h-3.5 w-3.5" />
                Enable Browser Alerts
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
