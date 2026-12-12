# Production Deployment, Configuration & Operational Recovery Guide

## 1. GitHub Pages + HashRouter Configuration

The frontend uses `HashRouter` ([`src/App.tsx`](../src/App.tsx)) and normalizes `VITE_BASE_PATH` in [`vite.config.ts`](../vite.config.ts).

1. **Repository Settings -> Pages:**
   - Set **Build and deployment Source** to **GitHub Actions**.
2. **Repository Settings -> Variables (`vars`):**
   - `VITE_SUPABASE_URL`: `https://<project-ref>.supabase.co`
   - `VITE_SUPABASE_ANON_KEY`: public Supabase anon key
   - `VITE_SITE_URL` *(optional)*: `https://aadhithianm.github.io/christ-mom-child-game`
   - Never place `SUPABASE_SERVICE_ROLE_KEY`, `REVEAL_SCHEDULER_SECRET`, or SMTP secrets in `VITE_*` variables or GitHub repository source files.
3. **Workflows:**
   - [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) validates formatting, ESLint, TypeScript, unit/E2E tests, production build (`/christ-mom-child-game/`), and secret scan on pushes and PRs.
   - [`.github/workflows/deploy-pages.yml`](../.github/workflows/deploy-pages.yml) deploys `dist/` to GitHub Pages on `main` (and manual dispatch) only after all checks and secret scans succeed.

---

## 2. Supabase Redirect Allow-List & Backend Deployment

### Database Migrations (Ordered)
Apply migrations sequentially in Supabase SQL Editor or via `supabase db push`:
1. `supabase/migrations/202612120001_phase04_registration_schema.sql`
2. `supabase/migrations/202612120002_phase05_student_profile_rpc.sql`
3. `supabase/migrations/202612120003_phase06_admin_schema.sql`
4. `supabase/migrations/202612120004_phase07_assignments_schema.sql`
5. `supabase/migrations/202612120005_phase08_reveal_and_notifications.sql`
6. `supabase/migrations/202612120006_phase09_security_hardening.sql`

### Auth URL & Redirect Allow-List
In **Supabase Dashboard -> Authentication -> URL Configuration**:
- **Site URL:** `https://aadhithianm.github.io/christ-mom-child-game`
- **Additional Redirect URLs:**
  - `https://aadhithianm.github.io/christ-mom-child-game/#/auth/callback`
  - `https://aadhithianm.github.io/christ-mom-child-game/#/reveal`
  - `http://localhost:5173/#/auth/callback`
  - `http://localhost:5173/#/reveal`

### Edge Functions & Server Secrets
Deploy all six Edge Functions matching [`supabase/config.toml`](../supabase/config.toml):
- `register-student` (`verify_jwt = false`)
- `resend-magic-link` (`verify_jwt = false`)
- `admin-email-correction` (`verify_jwt = true`)
- `confirm-email-change` (`verify_jwt = false`)
- `activate-reveal` (`verify_jwt = false`)
- `dispatch-notifications` (`verify_jwt = true`)

Configure Edge Function secrets (via Supabase Dashboard -> Edge Functions -> Secrets):
- `SITE_URL`: `https://aadhithianm.github.io/christ-mom-child-game`
- `ALLOWED_ORIGINS`: `https://aadhithianm.github.io,http://localhost:5173`
- `REVEAL_SCHEDULER_SECRET`: high-entropy random string used only by scheduled cron calls (`x-scheduler-secret`)
- `RESEND_API_KEY`: Resend REST API key used by `activate-reveal`, `dispatch-notifications`, and `admin-email-correction` to send branded reveal and replacement-email verification messages
- `EMAIL_FROM`: Verified Resend sender identity (for example `Christmas Child <no-reply@mail.yourdomain.org>`)
- `EMAIL_SEND_HOOK_URL` *(optional)*: HTTPS webhook override for transactional email delivery (takes precedence over `RESEND_API_KEY` when set)

---

## 3. Rollback & Operational Recovery Procedures

### A. Frontend Rollback (GitHub Pages)
1. Re-run `.github/workflows/deploy-pages.yml` from the last known good tag/commit on `main`, OR revert the offending PR cleanly on GitHub and push the revert commit to `main` so GitHub Actions rebuilds `dist/` without history rewrites.

### B. Edge Function Rollback
1. Re-deploy the previous commit's function source via Supabase CLI (`supabase functions deploy <fn-name>`).
2. No destructive database schema rollback is required for Edge Function updates.

### C. Post-Lock Student Withdrawal
If a registered participant withdraws after `assignments_locked = true` and before reveal activation:
- Use `/admin/assignments` (`admin_resolve_post_lock_withdrawal(student_id, reason)`), which splices `prev_mom -> next_child` atomically while re-running `verify_assignment_cycle_invariants`, preserving confidentiality and avoiding draw regeneration.
- Do **not** manually delete rows from `public.assignments`.

### D. Email Correction Recovery
- Replacement addresses remain in `registrations.pending_email` until the student opens the verification link (`confirm-email-change`).
- If a student typed an unreachable address and never clicked the old link, an admin may issue a new correction request for that student (the existing `student_id`, `user_id`, and assignment edges remain unchanged).

### E. Reveal Activation & Notification Outbox Recovery
- **Missed/delayed cron:** Sign in as an admin at `/admin/reveal` and click **Activate Reveal Now**. Both scheduled and manual triggers call idempotent `activate_reveal_core()`.
- **Email provider outage during reveal:** Reveal remains open in `event_settings.reveal_activated_at`; failed rows in `notification_logs` stay marked `failed`. Once SMTP/hook recovers, visit `/admin/notifications` and click **Retry Failed Notifications** (re-queues `failed -> queued` without duplicating logical rows, then invokes `dispatch-notifications`).

### F. Database Snapshot Recovery
Before any manual SQL intervention on a live event:
1. Enable/verify Supabase Point-in-Time Recovery (PITR) or capture a `pg_dump` snapshot offline (excluding Git).
2. Prefer additive forward SQL patches over destructive `DROP` / `TRUNCATE` statements.
