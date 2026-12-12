# Supabase Backend Setup — Christmas Child (Phase 04)

This directory contains PostgreSQL migrations, RLS policies, atomic RPCs, and Edge Functions for Christmas Child.

## 1. Apply the database migrations

Apply all SQL migrations in chronological order using either:

- **Supabase Dashboard:** SQL Editor -> run in order:
  1. `supabase/migrations/202612120001_phase04_registration_schema.sql`
  2. `supabase/migrations/202612120002_phase05_student_profile_rpc.sql`
  3. `supabase/migrations/202612120003_phase06_admin_schema.sql`
  4. `supabase/migrations/202612120004_phase07_assignments_schema.sql`
  5. `supabase/migrations/202612120005_phase08_reveal_and_notifications.sql`
  6. `supabase/migrations/202612120006_phase09_security_hardening.sql`
- **Supabase CLI:** `supabase db push` after linking your project.

For full production deployment, GitHub Pages setup, redirect allow-lists, and rollback/recovery steps, see [`docs/DEPLOYMENT_AND_RECOVERY.md`](../docs/DEPLOYMENT_AND_RECOVERY.md).

This creates:
- `public.event_settings` (seeded with `"Christmas Child 2026"`, `"Asia/Kolkata"`, `registration_open = true`)
- `public.students`
- `public.registrations` (locked after registration, unique on `student_id` and `lower(trim(email))`)
- `public.registration_rate_limits`
- `public.notification_logs` (`registration_confirmation` and `reveal_notification` only; no reminder type)
- RLS policies, explicit `REVOKE`/`GRANT`s, atomic RPCs, and the `auth.users` email verification sync trigger.

## 2. Import the student seed CSV (local-only, never committed)

Keep your real student CSV untracked (ignored via `.gitignore`). Run the importer with your `SUPABASE_SERVICE_ROLE_KEY` in your shell session (never commit it or put it in `VITE_*` variables):

```powershell
$env:SUPABASE_URL="https://your-project-ref.supabase.co"
$env:SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"
node scripts/import-students.mjs "docs/MCA_26PCA_Students - Students.csv"
```

## 3. Deploy Edge Functions & set secrets

Deploy the Edge Functions:
- `supabase/functions/register-student` (`verify_jwt = false`)
- `supabase/functions/resend-magic-link` (`verify_jwt = false`)
- `supabase/functions/admin-email-correction` (`verify_jwt = true`)
- `supabase/functions/confirm-email-change` (`verify_jwt = false`)
- `supabase/functions/activate-reveal` (`verify_jwt = false`, enforces admin JWT or `x-scheduler-secret`)
- `supabase/functions/dispatch-notifications` (`verify_jwt = true`, admin-only outbox retry)

Set `REVEAL_SCHEDULER_SECRET` in Supabase Edge Function secrets for scheduled automatic reveal invocation (e.g., via Supabase Cron / `pg_cron` calling `activate-reveal` with `{"mode":"scheduler"}` and header `x-scheduler-secret`).

To grant an administrator account access:
1. For password login (e.g. username `iamsanta`), create an Auth user in **Supabase Dashboard -> Authentication -> Users -> Add user** with email `iamsanta@admin.christmaschild.local` (or set custom `VITE_ADMIN_LOGIN_DOMAIN` in build vars) and set their password directly inside Supabase Auth (never commit passwords in source files).
2. Insert their `auth.users.id` into `public.admin_roles` from the Supabase SQL Editor:

```sql
INSERT INTO public.admin_roles (user_id, role)
SELECT id, 'event_admin'
FROM auth.users
WHERE lower(email) IN ('iamsanta@admin.christmaschild.local', 'coordinator@example.edu')
ON CONFLICT (user_id) DO NOTHING;
```

Set Edge Function secrets in Supabase (Dashboard -> Edge Functions -> Secrets, or `supabase secrets set`):
- `SITE_URL`: deployed frontend base URL (e.g. `https://aadhithianm.github.io/christ-mom-child-game`)
- `ALLOWED_ORIGINS`: comma-separated allowed browser origins (e.g. `https://aadhithianm.github.io,http://localhost:5173`)
- (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` are injected automatically in hosted Supabase Edge Functions.)

## 4. Configure Supabase Auth Magic Link & SMTP

1. **Authentication -> URL Configuration:**
   - Set **Site URL** to your deployed GitHub Pages URL.
   - Add Redirect URLs: `http://localhost:5173/#/auth/callback` and `https://aadhithianm.github.io/christ-mom-child-game/#/auth/callback`.
2. **Authentication -> Email Templates -> Magic Link:**
   - Subject: `Your Christmas journey has begun!`
   - Body: Welcome `{{ .Data.full_name }}` (`{{ .Data.reg_no }}`), confirm registration is locked, state that the assigned Christmas Child remains hidden until official reveal, and include `{{ .ConfirmationURL }}`.
3. **Authentication -> SMTP Settings:** Configure Supabase built-in or custom SMTP for reliable delivery.
