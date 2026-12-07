import type { Metadata } from "next";
import { Suspense } from "react";
import { isPhoneOtpConfigured } from "@/lib/auth/session";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Sign In",
  description: "Sign in to your Royal Cut Barbers account.",
};

export default function LoginPage() {
  const phoneOtpEnabled = isPhoneOtpConfigured();

  return (
    <main className="mx-auto max-w-md px-4 py-16 sm:py-24">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-[var(--bg-elevated)]" />}>
        <LoginForm phoneOtpEnabled={phoneOtpEnabled} />
      </Suspense>
    </main>
  );
}
