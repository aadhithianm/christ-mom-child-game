# Phase 09 Security & Threat Model Review

Reviewed against [`docs/SECURITY.md`](./SECURITY.md) across all database migrations (`202612120001` through `202612120006`), Edge Functions, and the built Vite production bundle.

| Control Area | Implementation Verified | Status |
| --- | --- | --- |
| **RLS & Explicit Grants** | `ENABLE ROW LEVEL SECURITY` + `REVOKE ALL FROM PUBLIC, anon, authenticated` on `event_settings`, `students`, `registrations`, `registration_rate_limits`, `notification_logs`, `admin_roles`, `admin_audit_logs`, `email_change_requests`, and `assignments`. Only `registrations` allows `authenticated` `SELECT` scoped strictly to `user_id = auth.uid()`. | Verified |
| **Assignment Secrecy** | Zero direct client `SELECT` grants on `assignments`. All admin RPCs exclude assignment pairs (`admin_get_overview`, `admin_list_students`, `admin_get_assignment_status`, `admin_get_reveal_status`, `admin_list_notifications`, `admin_list_audit_logs`). No UI viewer or export endpoint exists. | Verified |
| **Reveal Isolation** | `get_my_child()` accepts no client student identifier, resolves identity solely from `auth.uid()`, requires verified eligible registration + `assignments_locked = true` + `reveal_activated_at IS NOT NULL`, and returns only `child_name` and `child_reg_no` (never Mom identity). | Verified |
| **Enumeration Resistance** | `register-student` and `resend-magic-link` return uniform responses across unknown, ineligible, already-claimed, and unverified cases, throttled atomically via `check_and_consume_rate_limit`. | Verified |
| **Concurrent Registration Safety** | `precheck_registration_claim` validates prior to `createUser`; `claim_student_registration` locks the student row (`FOR UPDATE`), enforces unique constraints (`student_id`, `user_id`, `lower(trim(email))`), and rolls back transient auth users on conflict. | Verified |
| **Email Correction Integrity** | `admin_request_email_correction` preserves `student_id`, `registration_id`, and `user_id`, stores new email as `pending_email` with hashed 24h token, requires `finalize_email_correction` verification, and records audit entries. In Phase 09, `admin-email-correction` avoids falling back to `signInWithOtp` for unverified new addresses when `EMAIL_SEND_HOOK_URL` is unset. | Verified |
| **Reveal Activation & Notifications** | `activate_reveal_core` is transactional and idempotent; notifications exclude reminders at DB `CHECK` constraint level (`registration_confirmation`, `reveal_notification`); reveal emails carry only secure sign-in links; retries reuse existing outbox rows; provider failures do not roll back reveal. | Verified |
| **Edge Function & Search Hardening** | CORS emits `Vary: Origin` when `ALLOWED_ORIGINS` is configured; `admin_list_students` and `admin_list_audit_logs` use literal `strpos(...) > 0` substring matching; trigger function `sync_registration_email_verified()` revoked from `PUBLIC, anon, authenticated`. | Verified |
| **Repository & Bundle Secrets** | `.env` and local student CSV remain gitignored; automated bundle scans check `dist/assets/*.js` for `SERVICE_ROLE`, `SUPABASE_SERVICE`, `REVEAL_SCHEDULER_SECRET`, and `EMAIL_SEND_HOOK_URL`. | Verified |

## Accepted Infrastructure Limitation
Per [`docs/SECURITY.md`](./SECURITY.md), Supabase project owners or holders of the `service_role` credential can inspect raw PostgreSQL tables. UI and RLS controls protect against student/client/admin-app disclosure only; production secret management relies on restricting project-owner and `service_role` access.
