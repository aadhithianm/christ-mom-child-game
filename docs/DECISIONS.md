# Product and Engineering Decisions

These decisions are frozen unless the product owner explicitly changes them.

| Decision | Current choice |
|---|---|
| Product | Christmas Child student Secret Santa experience |
| Registration fields | Registration number and email only |
| Student name | Obtained from preloaded seed data |
| Registration lock | Locked after successful registration |
| Student email edits | Not allowed |
| Admin email correction | New email verification required; audited |
| Authentication | Supabase magic link |
| Assignment | Random one-to-one circular permutation |
| Self assignment | Prohibited |
| Participant minimum | At least two eligible verified participants |
| Assignment generation | Atomic backend/database transaction |
| Participant freeze | Required before generation |
| Assignment lock | Required before reveal |
| Reveal activation | Scheduled automatic and manual override |
| Activation behaviour | Same idempotent backend operation |
| Reveal email recipients | All successfully registered and email-verified students |
| Reveal email content | Secure link only; no child identity |
| Reminder emails | None |
| Student reveal access | Own assigned child's name and registration number only |
| Student Mom visibility | Never before official gift exchange |
| Admin assignment visibility | No mapping in admin application |
| Failed notification | Retry; reveal remains active |
| Time handling | Store UTC, display configured IANA timezone |
| Frontend hosting | GitHub Pages |
| Backend | Supabase |
| 3D | Three.js through React Three Fiber; selected routes only |
| Narrative | Santa travels in sleigh and delivers contextual messages |
| Git publishing | Push each completed phase to a feature branch; human review before merge |

## Decisions requiring explicit product-owner input

- Final event name/branding beyond “Christmas Child”.
- Actual event dates and reveal timestamp.
- Final student seed-data import format.
- Email provider and sender domain.
- Supabase project and production redirect URLs.
- Whether infrastructure-owner confidentiality is required beyond normal application access controls.
- Final licensed/commissioned 3D Santa, sleigh and village assets.

## Phase 01 foundation decisions

- **Package manager:** `npm` with committed `package-lock.json` and `npm ci` in CI.
- **Routing:** `HashRouter` from `react-router-dom` to support root and nested routes on GitHub Pages without server rewrite rules.
- **Vite base path:** Configurable via `VITE_BASE_PATH` (defaults to `/` for local development and tests; set to `/christ-mom-child-game/` in CI/GitHub Pages production builds).
- **Quality tooling:** Prettier, ESLint (strict TypeScript + React Hooks + `jsx-a11y`), `tsc -b --noEmit`, and Vitest + Testing Library (`jsdom`).

## Phase 03 3D world decisions

- **3D libraries:** Added `three`, `@react-three/fiber`, `@react-three/drei`, `gsap`, and `@types/three`, strictly lazy-loaded via `React.lazy` into the async `VillageCanvas` chunk so registration and admin routes pay zero 3D bundle cost.
- **3D asset strategy:** Built cohesive, repository-authored procedural Three.js geometry for the village, Santa, sleigh, reindeer, and envelope (`docs/THREE_JS_ASSETS.md`) so the world works offline with zero third-party licensing risk or external asset fetches; external `.glb` models can replace individual rig components later without changing `ChristmasWorldScene` props.

## Phase 04 registration decisions

- **Email delivery:** Uses Supabase Auth built-in / custom SMTP magic-link verification (`Your Christmas journey has begun!` template) triggered only after atomic claim succeeds in `register-student`.
- **CSV seed privacy & mapping:** Local seed CSVs (`docs/*.csv`, `supabase/seed/*.csv`) are gitignored; `scripts/import-students.mjs` maps `Register Number` -> `reg_no`, `Name` -> `full_name`, derives `is_eligible` from `Notes`, and ignores any CSV `Email` column so students supply their own email.
- **Event defaults:** Initial `event_settings` row seeds `"Christmas Child 2026"`, `"Asia/Kolkata"`, and `registration_open = true`.

## Phase 05 auth and student dashboard decisions

- **HashRouter callback handling:** Kept `detectSessionInUrl: false` in `supabaseClient.ts` and built `parseAuthCallbackParams` + `AuthCallbackPage` to handle PKCE `?code=...`, `?token_hash=...&type=...`, implicit `#access_token=...`, and `#error_code=otp_expired` cleanly alongside `HashRouter`, scrubbing tokens from `window.history` after verification.
- **Authoritative student session verification:** Added `get_my_student_profile()` (`SECURITY DEFINER` deriving caller from `auth.uid()`) so private student routes require both an active Supabase Auth session and a verified locked registration row.
