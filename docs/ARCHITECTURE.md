# Technical Architecture

## Stack

- React + Vite + TypeScript
- React Router; `HashRouter` is recommended for GitHub Pages SPA routing.
- Tailwind CSS or a consistent CSS token/component system.
- Three.js through React Three Fiber for selected 3D scenes.
- Drei for R3F helpers where useful.
- GSAP for complex cinematic timelines.
- Motion for ordinary UI transitions.
- Supabase Auth, PostgreSQL, RLS and Edge Functions.
- Transactional email provider for registration confirmation and reveal notifications.
- GitHub Actions for CI and GitHub Pages deployment.

Do not add a second animation library for the same responsibility without a clear reason.

## Frontend boundaries

Frontend may contain only public configuration:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY` or publishable key

Never expose:
- Supabase service-role key;
- provider API keys;
- signing/encryption secrets;
- GitHub tokens;
- privileged database credentials.

GitHub Pages is static hosting. It cannot run trusted backend code or hold server secrets.

## Backend operations

Implement trusted operations in Edge Functions and/or carefully scoped database RPCs:
- register student;
- verify registration/email identity;
- admin correct email;
- admin list registrations;
- generate assignments;
- validate and lock assignments;
- schedule reveal;
- activate reveal;
- get authenticated student's own child;
- enqueue/process reveal notifications;
- inspect notification status;
- audit admin actions.

Assignment generation must be atomic in a single PostgreSQL transaction/RPC, not a sequence of client-side calls.

## Suggested entities

### students
- `id UUID PRIMARY KEY`
- `reg_no TEXT UNIQUE`
- `full_name TEXT`
- `is_eligible BOOLEAN`
- timestamps

### registrations
- `id UUID PRIMARY KEY`
- `student_id UUID UNIQUE REFERENCES students`
- `user_id UUID UNIQUE REFERENCES auth.users`
- `email TEXT`
- `pending_email TEXT NULL`
- `is_locked BOOLEAN`
- email verification status and timestamps
- registered timestamp
- unique case-insensitive index on `lower(email)`

### assignments
- `id UUID PRIMARY KEY`
- `mom_student_id UUID UNIQUE REFERENCES students`
- `child_student_id UUID UNIQUE REFERENCES students`
- created timestamp
- check constraint `mom_student_id <> child_student_id`
- no ordinary client SELECT grants/policies

### admin_roles
- trusted mapping from auth user to admin role.

### admin_audit_logs
- actor, action, target, previous/new values, timestamp.
- Avoid putting assignment relationships in logs.

### event_settings
- event name;
- registration state;
- participant freeze state;
- assignment generated/locked state;
- reveal timestamp;
- timezone;
- reveal activated timestamp and actor;
- event lifecycle metadata.

### notification_logs / outbox
- student ID;
- event ID;
- notification type;
- recipient email;
- delivery state;
- provider message ID;
- attempts and timestamps.
- unique logical dedupe key such as `(event_id, student_id, notification_type)`.

## Student result API

`get_my_child` must derive the caller from `auth.uid()`. It must not accept a student ID or registration number as a parameter. It must:
- require authenticated user;
- require verified email/registered identity;
- require reveal activated;
- return only child's name and registration number;
- never return Mom identity, other mappings or assignment table data.

Use a carefully scoped `SECURITY DEFINER` function with fixed `search_path`, explicit grants/revokes and minimal output, or a trusted Edge Function. Review security implications before choosing.

## Admin API

Admin operations must validate admin status server-side against trusted data. The admin UI can see registrations, eligibility and notification status, but no assignment mapping. Do not provide an admin endpoint that returns the mapping.

## Reliability

- Registration must be atomic/idempotent and race-safe.
- Reveal activation must be idempotent.
- Notification enqueue must be transactional with activation or use a reliable outbox pattern.
- Notification sending must be retryable and deduplicated.
- Email correction must not change stable student identity.
- Freeze participant list before assignment generation.
- All timestamps stored UTC; display configured IANA timezone.

## Deployment

- GitHub Pages for static frontend.
- GitHub Actions build/deploy.
- Vite `base` configured for repository path.
- HashRouter avoids Pages SPA route fallback issues.
- Configure Supabase redirect allow-list for deployed callback URL.
- Backend secrets live only in Supabase Edge Function secrets.
