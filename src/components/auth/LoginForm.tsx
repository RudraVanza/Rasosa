"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Lock, Mail, Smartphone } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { loginSchema, type LoginInput } from "@/lib/validation/auth";
import { SHOP_CONFIG } from "@/config/shop";
import { useToast } from "@/components/ui/ToastProvider";
import { ActionButton } from "@/components/ui/Button";

export function LoginForm({ phoneOtpEnabled }: { phoneOtpEnabled: boolean }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { pushToast } = useToast();
  const [oauthLoading, setOauthLoading] = useState(false);

  const nextPath = searchParams.get("next") ?? "/account";
  const callbackError = searchParams.get("error");
  const supabaseReady = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginInput) => {
    if (!supabaseReady) {
      pushToast({
        type: "error",
        title: "Supabase not configured",
        description: "Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local.",
      });
      return;
    }

    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: values.email,
      password: values.password,
    });

    if (error) {
      pushToast({
        type: "error",
        title: "Sign in failed",
        description: error.message,
      });
      return;
    }

    pushToast({ type: "success", title: "Welcome back!" });
    router.push(nextPath.startsWith("/") ? nextPath : "/account");
    router.refresh();
  };

  const handleGoogleSignIn = async () => {
    if (!supabaseReady) {
      pushToast({
        type: "error",
        title: "Supabase not configured",
        description: "Configure your Supabase environment variables first.",
      });
      return;
    }

    setOauthLoading(true);
    const supabase = createSupabaseBrowserClient();
    const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo },
    });

    if (error) {
      setOauthLoading(false);
      pushToast({
        type: "error",
        title: "Google sign in failed",
        description: error.message,
      });
    }
  };

  return (
    <div className="rounded-3xl border border-[var(--border-gold)] bg-[var(--bg-elevated)] p-7 sm:p-10">
      <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[var(--accent-gold)]">
        {SHOP_CONFIG.name}
      </p>
      <h1 className="font-display mt-2 text-4xl font-bold">Welcome Back</h1>
      <p className="mt-2 text-sm text-[var(--text-secondary)]">
        Sign in to book faster, manage appointments, and track your Royal Points.
      </p>

      {callbackError && (
        <div className="mt-4 rounded-xl border border-[var(--status-danger)]/40 bg-[var(--status-danger)]/10 px-4 py-3 text-xs text-[var(--status-danger)]">
          Authentication link expired or invalid. Please sign in again.
        </div>
      )}

      {!supabaseReady && (
        <div className="mt-4 rounded-xl border border-[var(--border-gold)] bg-[var(--accent-gold)]/10 px-4 py-3 text-xs text-[var(--text-secondary)]">
          Local preview mode: set Supabase keys in <code>.env.local</code> to enable live sign-in.
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
        <div>
          <label
            htmlFor="login-email"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
          >
            Email
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[var(--text-muted)]" />
            <input
              id="login-email"
              type="email"
              autoComplete="email"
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

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="login-password"
              className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
            >
              Password
            </label>
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-[var(--accent-gold)] hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[var(--text-muted)]" />
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              {...register("password")}
              placeholder="••••••••"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] py-3 pl-10 pr-4 text-sm text-[var(--text-primary)] focus:border-[var(--accent-gold)] focus:outline-none"
            />
          </div>
          {errors.password && (
            <p className="mt-1 text-xs text-[var(--status-danger)]">
              {errors.password.message}
            </p>
          )}
        </div>

        <ActionButton type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting ? "Signing In..." : "Sign In"}
        </ActionButton>
      </form>

      <div className="my-6 flex items-center gap-3 text-xs text-[var(--text-muted)]">
        <span className="h-[1px] flex-1 bg-[var(--border-subtle)]" />
        <span>OR</span>
        <span className="h-[1px] flex-1 bg-[var(--border-subtle)]" />
      </div>

      <div className="space-y-3">
        <ActionButton
          type="button"
          variant="outline"
          disabled={oauthLoading}
          onClick={handleGoogleSignIn}
          className="w-full"
        >
          {oauthLoading ? "Connecting Google..." : "Continue with Google"}
        </ActionButton>

        <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-4 py-3 text-xs text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-2">
            <Smartphone className="h-4 w-4" />
            Phone OTP Sign-In
          </span>
          <span className="rounded-full border border-[var(--border-subtle)] px-2.5 py-0.5 text-[10px] uppercase tracking-wider">
            {phoneOtpEnabled ? "Available" : "Disabled (No SMS Provider)"}
          </span>
        </div>
      </div>

      <p className="mt-6 text-center text-xs text-[var(--text-secondary)]">
        New to {SHOP_CONFIG.name}?{" "}
        <Link href="/signup" className="font-semibold text-[var(--accent-gold)] hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}
