"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Gift, Lock, Mail, Phone, User } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { signupSchema, type SignupInput } from "@/lib/validation/auth";
import { SHOP_CONFIG } from "@/config/shop";
import { useToast } from "@/components/ui/ToastProvider";
import { ActionButton } from "@/components/ui/Button";

export function SignupForm() {
  const searchParams = useSearchParams();
  const { pushToast } = useToast();
  const [verificationEmail, setVerificationEmail] = useState<string | null>(null);
  const initialRef = searchParams.get("ref") ?? "";

  const supabaseReady = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupInput>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      referralCode: initialRef,
    },
  });

  const onSubmit = async (values: SignupInput) => {
    if (!supabaseReady) {
      pushToast({
        type: "error",
        title: "Supabase not configured",
        description: "Add Supabase keys to .env.local to register accounts.",
      });
      return;
    }

    const supabase = createSupabaseBrowserClient();
    const callbackUrl = new URL("/auth/callback", window.location.origin);
    callbackUrl.searchParams.set("next", "/account");
    if (values.referralCode) {
      callbackUrl.searchParams.set("ref", values.referralCode.trim().toUpperCase());
    }

    const { error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: {
        emailRedirectTo: callbackUrl.toString(),
        data: {
          full_name: values.fullName,
          phone: values.phone || null,
        },
      },
    });

    if (error) {
      pushToast({
        type: "error",
        title: "Sign up failed",
        description: error.message,
      });
      return;
    }

    setVerificationEmail(values.email);
  };

  if (verificationEmail) {
    return (
      <div className="rounded-3xl border border-[var(--border-gold)] bg-[var(--bg-elevated)] p-8 text-center sm:p-10">
        <CheckCircle2 className="mx-auto h-12 w-12 text-[var(--status-success)]" />
        <h1 className="font-display mt-4 text-3xl font-bold">
          Check Your Inbox
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
          We sent a verification link to{" "}
          <span className="font-semibold text-[var(--text-primary)]">
            {verificationEmail}
          </span>
          . Click the link to activate your Royal Cut account and start earning points.
        </p>
        <div className="mt-6">
          <ActionButton href="/login" variant="outline">
            Back to Sign In
          </ActionButton>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-3xl border border-[var(--border-gold)] bg-[var(--bg-elevated)] p-7 sm:p-10">
      <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[var(--accent-gold)]">
        {SHOP_CONFIG.name}
      </p>
      <h1 className="font-display mt-2 text-4xl font-bold">Create Account</h1>
      <p className="mt-2 text-sm text-[var(--text-secondary)]">
        Earn loyalty points on every visit, unlock Silver/Gold/Platinum tiers, and rebook in one tap.
      </p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
        <div>
          <label
            htmlFor="signup-name"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
          >
            Full Name *
          </label>
          <div className="relative">
            <User className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[var(--text-muted)]" />
            <input
              id="signup-name"
              type="text"
              autoComplete="name"
              {...register("fullName")}
              placeholder="Aarav Shah"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] py-3 pl-10 pr-4 text-sm text-[var(--text-primary)] focus:border-[var(--accent-gold)] focus:outline-none"
            />
          </div>
          {errors.fullName && (
            <p className="mt-1 text-xs text-[var(--status-danger)]">
              {errors.fullName.message}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="signup-email"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
          >
            Email *
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[var(--text-muted)]" />
            <input
              id="signup-email"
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
          <label
            htmlFor="signup-phone"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
          >
            Phone (Optional)
          </label>
          <div className="relative">
            <Phone className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[var(--text-muted)]" />
            <input
              id="signup-phone"
              type="tel"
              autoComplete="tel"
              {...register("phone")}
              placeholder="+91 98765 43210"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] py-3 pl-10 pr-4 text-sm text-[var(--text-primary)] focus:border-[var(--accent-gold)] focus:outline-none"
            />
          </div>
          {errors.phone && (
            <p className="mt-1 text-xs text-[var(--status-danger)]">
              {errors.phone.message}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="signup-password"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
          >
            Password * (min 8 characters)
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[var(--text-muted)]" />
            <input
              id="signup-password"
              type="password"
              autoComplete="new-password"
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

        <div>
          <label
            htmlFor="signup-referral"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
          >
            Referral Code (Optional)
          </label>
          <div className="relative">
            <Gift className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[var(--text-muted)]" />
            <input
              id="signup-referral"
              type="text"
              {...register("referralCode")}
              placeholder="RCB-XXXXXX"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] py-3 pl-10 pr-4 text-sm uppercase text-[var(--text-primary)] focus:border-[var(--accent-gold)] focus:outline-none"
            />
          </div>
        </div>

        <ActionButton type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting ? "Creating Account..." : "Create Account"}
        </ActionButton>
      </form>

      <p className="mt-6 text-center text-xs text-[var(--text-secondary)]">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-[var(--accent-gold)] hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
