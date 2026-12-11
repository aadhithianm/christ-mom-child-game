# Phase 04 — Student Registration

## Objective
Implement the real registration flow against trusted backend operations.

## Tasks
- Registration form with registration number and email only.
- Server validates seed student and eligibility.
- Prevent registration enumeration.
- Ensure unique registration/email with database constraints.
- Make operation atomic and race-safe.
- Create/associate authentication identity only after valid claim process.
- Lock registration after success.
- Send immediate registration confirmation.
- Implement confirmation and email-sent screens.
- Add rate limiting and resend cooldown.

## Exit criteria
- eligible student registers;
- invalid/ineligible/claimed paths fail safely;
- duplicate race test passes;
- student cannot edit locked details;
- confirmation email does not disclose assignment;
- phase branch pushed and reported.
