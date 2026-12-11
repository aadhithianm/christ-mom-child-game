# Security, Privacy and Threat Model

## Assets to protect

- Student identity and email.
- Registration claim and verification state.
- Student-to-assignment relationships.
- Reveal timing and event lifecycle.
- Admin capabilities.
- Provider credentials and service-role secrets.

## Threats

Consider:
- registration number enumeration;
- one student claiming another student's registration number;
- duplicate registrations and race conditions;
- IDOR and forged student identifiers;
- email takeover or stale email;
- leaked magic links;
- unauthorised admin access;
- assignment enumeration;
- accidental assignment disclosure in logs, analytics or email;
- duplicate reveal activation and notification delivery;
- malicious or compromised frontend.

## Mandatory controls

- Do not disclose whether an arbitrary registration number exists to unauthorised callers.
- Do not create a fully privileged authenticated account before a registration claim is validated.
- Validate registration eligibility and claim server-side.
- Enforce uniqueness in the database, not only in UI validation.
- Use short-lived, single-use authentication links according to provider capabilities.
- Verify email before private data access.
- Students cannot update registration identity fields.
- Email correction is pending until the new address is verified.
- RLS enabled on exposed tables.
- Explicit grants/revokes; RLS alone is not sufficient.
- No direct assignment table SELECT for `anon` or ordinary `authenticated` roles.
- No public endpoint to enumerate students or assignments.
- Derive student identity from `auth.uid()`.
- Admin role validated server-side.
- Admin endpoints return no assignment mapping.
- Keep service-role key only in trusted server environment.
- Rate-limit registration, link resend and sensitive endpoints.
- Audit admin email/eligibility/event changes.
- Do not log tokens, secrets, full magic links or assignment mappings.

## Assignment confidentiality

The normal student and event-admin application must not reveal Mom-to-child mappings. The event administrator UI must not have an assignment viewer or export.

Important limitation: a Supabase project owner or database/service-role administrator can inspect raw database records. RLS and UI restrictions do not defend against this privileged actor. If confidentiality from infrastructure owners is required, redesign storage around encryption with keys held outside that administrator's control and review operational recovery implications.

## Reveal security

- Backend reveal state is authoritative.
- Never rely on a frontend countdown to unlock the result.
- `get_my_child` derives identity from authenticated session.
- Return only the assigned child's name and registration number.
- Reveal notification email contains only a secure link.
- Do not put child identity in URL parameters, analytics, logs or email.
- Validate that the student's registered email is verified.
- Activation must be idempotent.
- Failed delivery must not roll back reveal activation.

## Security review gate

Before production:
- review RLS and grants;
- test student A cannot access student B;
- test student cannot query assignments directly;
- test admin cannot retrieve mapping through app/API;
- test unauthorised user cannot claim a seed registration;
- test duplicate registration race;
- test email correction verification;
- test manual/scheduled activation race;
- test duplicate notification retry;
- scan repository and build artifacts for secrets.
