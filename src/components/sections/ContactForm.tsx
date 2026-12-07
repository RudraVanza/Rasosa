"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Send } from "lucide-react";
import {
  contactInquirySchema,
  type ContactInquiryInput,
} from "@/lib/validation/contact";
import { useToast } from "@/components/ui/ToastProvider";
import { ActionButton } from "@/components/ui/Button";

export function ContactForm() {
  const { pushToast } = useToast();
  const [submitted, setSubmitted] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ContactInquiryInput>({
    resolver: zodResolver(contactInquirySchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      subject: "",
      message: "",
      companyWebsite: "",
    },
  });

  const onSubmit = async (values: ContactInquiryInput) => {
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await response.json();

      if (!response.ok) {
        pushToast({
          type: "error",
          title: "Could not send message",
          description: data.error ?? "Please check your inputs and try again.",
        });
        return;
      }

      setSubmitted(true);
      reset();
      pushToast({
        type: "success",
        title: "Inquiry received",
        description: data.message,
      });
    } catch {
      pushToast({
        type: "error",
        title: "Network error",
        description: "Please check your connection and try again.",
      });
    }
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="space-y-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6 sm:p-8"
    >
      {/* Honeypot anti-bot field (hidden from assistive tech & humans) */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="companyWebsite">Company Website</label>
        <input
          id="companyWebsite"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          {...register("companyWebsite")}
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label
            htmlFor="contact-name"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
          >
            Full Name *
          </label>
          <input
            id="contact-name"
            type="text"
            {...register("name")}
            placeholder="Aarav Shah"
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-4 py-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-gold)] focus:outline-none"
          />
          {errors.name && (
            <p className="mt-1 text-xs text-[var(--status-danger)]">
              {errors.name.message}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="contact-email"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
          >
            Email Address *
          </label>
          <input
            id="contact-email"
            type="email"
            {...register("email")}
            placeholder="aarav@example.com"
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-4 py-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-gold)] focus:outline-none"
          />
          {errors.email && (
            <p className="mt-1 text-xs text-[var(--status-danger)]">
              {errors.email.message}
            </p>
          )}
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label
            htmlFor="contact-phone"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
          >
            Phone (Optional)
          </label>
          <input
            id="contact-phone"
            type="tel"
            {...register("phone")}
            placeholder="+91 98765 43210"
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-4 py-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-gold)] focus:outline-none"
          />
          {errors.phone && (
            <p className="mt-1 text-xs text-[var(--status-danger)]">
              {errors.phone.message}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="contact-subject"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
          >
            Subject *
          </label>
          <input
            id="contact-subject"
            type="text"
            {...register("subject")}
            placeholder="Groom group booking inquiry"
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-4 py-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-gold)] focus:outline-none"
          />
          {errors.subject && (
            <p className="mt-1 text-xs text-[var(--status-danger)]">
              {errors.subject.message}
            </p>
          )}
        </div>
      </div>

      <div>
        <label
          htmlFor="contact-message"
          className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
        >
          Message *
        </label>
        <textarea
          id="contact-message"
          rows={4}
          {...register("message")}
          placeholder="Tell us what you're looking for..."
          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-4 py-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-gold)] focus:outline-none"
        />
        {errors.message && (
          <p className="mt-1 text-xs text-[var(--status-danger)]">
            {errors.message.message}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <ActionButton type="submit" disabled={isSubmitting}>
          <Send className="h-4 w-4" />
          {isSubmitting ? "Sending..." : "Send Message"}
        </ActionButton>

        {submitted && (
          <p className="text-xs font-medium text-[var(--status-success)]">
            Message sent! We&apos;ll get back to you shortly.
          </p>
        )}
      </div>
    </form>
  );
}
