"use client";

import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Lock } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  resetPasswordSchema,
  type ResetPasswordInput,
} from "@/lib/validation/auth";
import { useToast } from "@/components/ui/ToastProvider";
import { ActionButton } from "@/components/ui/Button";

export default function ResetPasswordPage() {
  const router = useRouter();
  const { pushToast } = useToast();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
  });

  const onSubmit = async (values: ResetPasswordInput) => {
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.updateUser({
        password: values.password,
      });

      if (error) {
        pushToast({ type: "error", title: "Update failed", description: error.message });
        return;
      }

      pushToast({
        type: "success",
        title: "Password updated",
        description: "You can now use your new password.",
      });
      router.push("/account");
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
        <h1 className="font-display text-3xl font-bold">Choose New Password</h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          Enter a strong password for your account.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
          <div>
            <label
              htmlFor="reset-password"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
            >
              New Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[var(--text-muted)]" />
              <input
                id="reset-password"
                type="password"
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
              htmlFor="reset-confirm"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
            >
              Confirm Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[var(--text-muted)]" />
              <input
                id="reset-confirm"
                type="password"
                {...register("confirmPassword")}
                placeholder="••••••••"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] py-3 pl-10 pr-4 text-sm text-[var(--text-primary)] focus:border-[var(--accent-gold)] focus:outline-none"
              />
            </div>
            {errors.confirmPassword && (
              <p className="mt-1 text-xs text-[var(--status-danger)]">
                {errors.confirmPassword.message}
              </p>
            )}
          </div>

          <ActionButton type="submit" disabled={isSubmitting} className="w-full">
            {isSubmitting ? "Saving..." : "Update Password"}
          </ActionButton>
        </form>
      </div>
    </main>
  );
}
