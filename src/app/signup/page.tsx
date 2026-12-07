import type { Metadata } from "next";
import { Suspense } from "react";
import { SignupForm } from "@/components/auth/SignupForm";

export const metadata: Metadata = {
  title: "Create Account",
  description: "Join Royal Cut Barbers to book faster and earn loyalty rewards.",
};

export default function SignupPage() {
  return (
    <main className="mx-auto max-w-md px-4 py-16 sm:py-24">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-[var(--bg-elevated)]" />}>
        <SignupForm />
      </Suspense>
    </main>
  );
}
