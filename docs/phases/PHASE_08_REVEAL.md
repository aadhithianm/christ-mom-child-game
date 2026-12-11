# Phase 08 — Reveal, Gift Animation and Notifications

## Objective
Deliver the signature reveal experience with secure data access and reliable notification delivery.

## Tasks
- Schedule reveal using trusted server scheduler.
- Manual override and scheduled trigger call same idempotent operation.
- Require assignment lock.
- Record activation once.
- Transactionally enqueue one reveal notification per verified registered student.
- Send secure link only; never include child's identity in email.
- Implement retryable outbox/worker with dedupe.
- Build dedicated gift reveal scene.
- Fetch current student's child only after authenticated backend authorisation.
- Display name and registration number as accessible HTML.
- Provide static/reduced-motion reveal.
- No reminder email workflow.

## Exit criteria
- early reveal denied;
- scheduled/manual race idempotent;
- only current student's result returned;
- no Mom identity returned;
- notification failures do not undo reveal;
- retries do not duplicate logical notifications;
- phase branch pushed and reported.
