# Royal Cut Barbers — Full-Stack Booking, Loyalty & PWA Platform

> **Sharp Cuts. Sharper Style.**  
> Production-ready, animated barbershop web application and Progressive Web App built with Next.js (App Router), TypeScript, Tailwind CSS, GSAP, Framer Motion, Lenis, and Supabase.

---

## 1. Key Features & Architecture

- **Public Pages & Storytelling Motion:** Home (`/`), Services (`/services`), Barbers (`/barbers`), Before/After Gallery (`/gallery`), Reviews (`/reviews`), About (`/about`), Contact (`/contact`), FAQ (`/faq`), and Offline Fallback (`/offline`).
- **Interactive Booking Engine (`/book` & `/manage/[token]`):**
  - Multi-service selection with combined duration, INR pricing, and loyalty points preview.
  - Visual clickable month calendar (`CalendarDatePicker`) with no artificial 30-day advance block (`bookingWindowDays: null` by default).
  - Atomic PostgreSQL `book_appointment` RPC supporting specific barbers or **"Any Available Barber"** with GIST exclusion constraint (`appointments_no_double_booking`) preventing double-booking under concurrency.
  - Guest booking via **Email OTP** (default; phone OTP disabled until an SMS provider is configured).
  - `.ics` calendar export, Google Calendar link, coupons, gift cards, and waitlist joining.
- **Role-Based Portals (`profiles.role` + PostgreSQL RLS):**
  - **Customer (`/account`):** Profile & channel preferences, appointment history, animated Loyalty Progress Ring & `Silver`/`Gold`/`Platinum` tier badge, QR reward vouchers, referral link, JSON data export, and account deletion.
  - **Barber (`/barber`):** RLS-scoped schedule showing only assigned appointments.
  - **Owner (`/admin`):** List + Day/Week calendars, manual walk-in/phone bookings, reschedule & status transitions, owner confirmation for suggested loyalty points (`auto_award_points = false` default), CRM + private customer notes, reward/counter-code redemption, review moderation, gallery uploads to Supabase Storage, animated analytics + CSV export, and shop settings.
- **Notifications & Scheduled Jobs:**
  - Single `NotificationProvider` interface (`ResendEmailProvider`, `InAppNotificationProvider`, `WebPushProvider`, and `WhatsAppStubProvider`).
  - 10-minute reminder dispatcher (`24h` & `2h`) and daily retention job (birthday bonuses + 45-day win-back) powered by **Supabase `pg_cron` + Edge Functions** with `reminders_sent` unique deduplication.

---

## 2. Local Development Setup

### Prerequisites
- Node.js 20+ and npm 10+
- A free [Supabase](https://supabase.com) project (for database, auth, storage, and cron)
- Optional: [Resend](https://resend.com) API key (for live email delivery)

### Option A: Quick Local Preview (No Supabase Required)
All public pages, animations, theme toggle, and the `/book` flow (with preview Email OTP hints and coupon `ROYAL10`) work out of the box without `.env.local`:

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.  
To test the optimized production build locally (e.g. on port `3001` if `3000` is in use):

```bash
npm run build
npx next start -p 3001
```

### Option B: Full Database & Auth Mode
1. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
2. Fill in your Supabase credentials and secrets in `.env.local` (never expose `SUPABASE_SERVICE_ROLE_KEY` to the browser):

| Variable | Scope | Description |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Your Supabase Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Supabase `anon` public key |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-only** | Supabase `service_role` key for atomic RPCs & admin APIs |
| `NEXT_PUBLIC_APP_URL` | Public | Base app URL (`http://localhost:3000` locally, Vercel URL in prod) |
| `CRON_SECRET` | **Server-only** | Random 32+ char secret authenticating cron & Edge Function requests |
| `BOOKING_TOKEN_SECRET` | **Server-only** | Random 32+ char secret signing guest Email OTP tokens |
| `RESEND_API_KEY` | **Server-only** | Resend API key for transactional & reminder emails |
| `RESEND_FROM_EMAIL` | **Server-only** | Verified sender address, e.g. `Royal Cut Barbers <bookings@yourdomain.com>` |
| `WHATSAPP_PROVIDER` | **Server-only** | `stub` by default until WhatsApp Cloud API / Twilio is configured |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Public | Optional Web Push VAPID public key (`npx web-push generate-vapid-keys`) |
| `VAPID_PRIVATE_KEY` | **Server-only** | Optional Web Push VAPID private key |
| `VAPID_SUBJECT` | **Server-only** | `mailto:hello@royalcutbarbers.in` |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Public | Optional Cloudflare Turnstile site key |
| `TURNSTILE_SECRET_KEY` | **Server-only** | Optional Cloudflare Turnstile secret key |
| `NEXT_PUBLIC_PHONE_OTP_ENABLED` | Public | `false` by default until SMS provider is configured in Supabase Auth |

---

## 3. Database Migrations & Seed Data

Run the ordered SQL files inside `supabase/migrations/` in **Supabase Dashboard → SQL Editor** (or via `supabase db push`):

1. `supabase/migrations/0001_extensions_and_enums.sql`
2. `supabase/migrations/0002_core_tables.sql`
3. `supabase/migrations/0003_functions_and_triggers.sql`
4. `supabase/migrations/0004_rls_policies.sql`
5. `supabase/migrations/0005_pg_cron_setup.sql`
6. `supabase/migrations/0006_loyalty_rpcs.sql`
7. `supabase/seed.sql` (seeds `shop_settings`, Mon–Sun `working_hours`, 3 barbers: **Aman**, **Rohan**, **Vikram**, 8 services, initial rewards, and welcome coupon `ROYAL10`).

> **Storage Bucket:** When uploading gallery photos from `/admin`, `/api/admin/gallery` automatically ensures the public `gallery` Supabase Storage bucket exists.

---

## 4. Creating Your First Owner Account & Linking Barbers

By default, every newly registered user receives `profiles.role = 'customer'`.

1. Sign up normally on `/signup` (or Google OAuth on `/login`) and verify your email.
2. Open **Supabase Dashboard → SQL Editor** and promote your account to `owner`:
   ```sql
   UPDATE profiles
   SET role = 'owner'
   WHERE email = 'owner@royalcutbarbers.in';
   ```
3. *(Optional)* To give a staff barber access to `/barber`, have them sign up first, then link their `profiles.id` to their `barbers` row:
   ```sql
   UPDATE profiles SET role = 'barber' WHERE email = 'aman@royalcutbarbers.in';
   UPDATE barbers
   SET profile_id = (SELECT id FROM profiles WHERE email = 'aman@royalcutbarbers.in')
   WHERE slug = 'aman';
   ```

---

## 5. Scheduled Reminders & Retention (Supabase `pg_cron` + Edge Functions)

Instead of Vercel Hobby cron, the 10-minute reminder loop and daily retention job use **Supabase `pg_cron` + `pg_net` + Edge Functions**:

1. **Enable Extensions:** In **Supabase Dashboard → Database → Extensions**, enable `pg_cron` and `pg_net`.
2. **Store Vault Secrets:** Run in SQL Editor:
   ```sql
   SELECT vault.create_secret('https://<YOUR_PROJECT_REF>.supabase.co', 'project_url');
   SELECT vault.create_secret('<YOUR_CRON_SECRET>', 'cron_secret');
   ```
3. **Deploy Edge Functions & Set Secrets:**
   ```bash
   supabase secrets set CRON_SECRET=<YOUR_CRON_SECRET> NEXT_PUBLIC_APP_URL=https://<YOUR_VERCEL_DOMAIN>
   supabase functions deploy process-reminders
   supabase functions deploy daily-retention
   ```
4. **Verify Cron Schedule (`0005_pg_cron_setup.sql`):**
   - `royal_cut_reminders_10m` (`*/10 * * * *`) → invokes `/functions/v1/process-reminders` → `POST /api/cron/reminders`
   - `royal_cut_retention_daily` (`30 3 * * *` UTC = 09:00 IST) → invokes `/functions/v1/daily-retention` → `POST /api/cron/retention`

> **Alternative:** Any external scheduler (e.g. cron-job.org / GitHub Actions) can also call `POST https://<YOUR_DOMAIN>/api/cron/reminders` directly with header `x-cron-secret: <CRON_SECRET>`.

---

## 6. Deploying to Vercel

1. Push the repository to GitHub/GitLab/Bitbucket and import it into **Vercel**.
2. Add all variables from `.env.example` in **Vercel Project Settings → Environment Variables** (set `NEXT_PUBLIC_APP_URL` to your production `https://...` domain).
3. In **Supabase Dashboard → Authentication → URL Configuration**:
   - Set **Site URL** to `https://<YOUR_DOMAIN>`.
   - Add `https://<YOUR_DOMAIN>/auth/callback` to **Redirect URLs**.
   - If using Google OAuth, enable the Google provider in Supabase Auth and add your Supabase callback URL in Google Cloud Console.
4. Deploy! Verify `/sitemap.xml`, `/robots.txt`, and `/manifest.webmanifest` load cleanly.

---

## 7. Customizing Shop Defaults

Edit **`src/config/shop.ts`** (single code config) and/or update **`shop_settings`** in the `/admin` dashboard:
- Shop name, tagline, address, phone, WhatsApp number, timezone (`Asia/Kolkata`), currency (`INR`), slot interval (`15 min`), min notice (`120 min`), cancellation cutoff (`180 min`), `autoAwardPoints` (`false`), and working hours.

---

## 8. Test Suite & Verification Checklist

### Automated Tests
```bash
npm run test       # Run all 9 Vitest suites (36 tests)
npm run typecheck  # TypeScript strict check (tsc --noEmit)
npm run lint       # ESLint check
npm run build      # Production Next.js build
```

### End-to-End Verification Checklist
- [ ] **Booking Conflicts & "Any Available":** Two simultaneous requests for the same barber & overlapping `[starts_at, ends_at)` result in 1 confirmed booking and 1 friendly `409 SLOT_TAKEN` prompt; `"Any Available"` distributes across free capable barbers before returning `409`.
- [ ] **Role Access & RLS:** `customer` cannot access `/admin` or `/barber` or insert into `points_ledger`; `barber` sees only appointments matching `barbers.profile_id`; `owner` has full management access.
- [ ] **Points Balance Integrity:** Confirming completed appointment points respects `auto_award_points = false` until owner confirms; ledger redemptions & manual deductions block any action that would bring balance below `0`; cancelling a redemption refunds `points_spent`.
- [ ] **Reminder Deduplication:** Calling `/api/cron/reminders` multiple times inside the same `24h` or `2h` window sends each channel once (`reminders_sent` unique constraint blocks duplicates); cancelled appointments are skipped and rescheduled appointments reset `'24h'`/`'2h'` dedup rows.
- [ ] **Timezone & DST Edge Cases:** All DB timestamps store UTC `timestamptz` while slot generation and UI render in `Asia/Kolkata` (`+05:30`), including lunch breaks (`14:00–15:00`), min notice, birthday matching across UTC midnight, and DST shifts.
