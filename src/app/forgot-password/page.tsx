"use client";

import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Mail, CheckCircle2 } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  forgotPasswordSchema,
  type ForgotPasswordInput,
} from "@/lib/validation/auth";
import { useToast } from "@/components/ui/ToastProvider";
import { ActionButton } from "@/components/ui/Button";

export default function ForgotPasswordPage() {
  const { pushToast } = useToast();
  const [sentTo, setSentTo] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
  });

  const onSubmit = async (values: ForgotPasswordInput) => {
    try {
      const supabase = createSupabaseBrowserClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=/reset-password`;
      const { error } = await supabase.auth.resetPasswordForEmail(values.email, {
        redirectTo,
      });

      if (error) {
        pushToast({ type: "error", title: "Request failed", description: error.message });
        return;
      }
      setSentTo(values.email);
    } catch {
      pushToast({
        type: "error",
        title: "Supabase not configured",
        description: "Configure Supabase environment variables first.",
      });
    }
  };

  return (
    <main className="mx-auto max-w-md px-4 py-16 sm:py-24">
      <div className="rounded-3xl border border-[var(--border-gold)] bg-[var(--bg-elevated)] p-7 sm:p-10">
        {sentTo ? (
          <div className="text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-[var(--status-success)]" />
            <h1 className="font-display mt-4 text-3xl font-bold">Reset Link Sent</h1>
            <p className="mt-3 text-sm text-[var(--text-secondary)]">
              If an account exists for <span className="font-semibold">{sentTo}</span>, you&apos;ll receive a password reset link shortly.
            </p>
            <div className="mt-6">
              <ActionButton href="/login" variant="outline">
                Back to Sign In
              </ActionButton>
            </div>
          </div>
        ) : (
          <>
            <h1 className="font-display text-3xl font-bold">Reset Password</h1>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              Enter your email address and we&apos;ll send you a secure reset link.
            </p>
            <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
              <div>
                <label
                  htmlFor="forgot-email"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
                >
                  Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[var(--text-muted)]" />
                  <input
                    id="forgot-email"
                    type="email"
                    {...register("email")}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] py-3 pl-10 pr-4 text-sm text-[var(--text-primary)] focus:border-[var(--accent-gold)] focus:outline-none"
                  />
                </div>
                {errors.email && (
                  <p className="mt-1 text-xs text-[var(--status-danger)]">
                    {errors.email.message}
                  </p>
                )}
              </div>
              <ActionButton type="submit" disabled={isSubmitting} className="w-full">
                {isSubmitting ? "Sending..." : "Send Reset Link"}
              </ActionButton>
            </form>
            <p className="mt-5 text-center text-xs text-[var(--text-secondary)]">
              <Link href="/login" className="text-[var(--accent-gold)] hover:underline">
                Back to Sign In
              </Link>
            </p>
          </>
        )}
      </div>
    </main>
  );
}
