# Phase 05 — Student Authentication and Dashboard

## Objective
Implement magic-link authentication and private student states before reveal.

## Tasks
- Configure Supabase Auth callback and allowed redirect behaviour.
- Handle callback success, expiry and failure.
- Verify authenticated identity against registration and email verification state.
- Build waiting dashboard with backend event state and configured timezone.
- Countdown is informational only; backend controls reveal.
- Provide safe sign-out and session handling.
- Ensure no child/Mom assignment data is available before reveal.

## Exit criteria
- magic link authenticates intended student;
- expired/invalid link recovery works;
- private route protected;
- waiting state reveals no assignment;
- phase branch pushed and reported.
