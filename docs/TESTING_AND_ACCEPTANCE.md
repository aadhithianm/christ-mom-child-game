# Testing and Acceptance Gates

## Required automated checks

Use the repository's existing tooling. At minimum, establish:
- formatting check;
- lint;
- TypeScript typecheck;
- unit tests;
- component tests for key forms/states;
- integration tests for trusted backend operations;
- end-to-end tests for registration, authentication, waiting and reveal;
- production build.

Do not invent successful test output. Report exact commands and actual outcomes.

## Core product tests

### Registration
- eligible seed registration succeeds;
- ineligible/unknown/claimed registration fails safely;
- student name comes from seed data;
- duplicate registration is blocked at database level;
- concurrent registration attempts cannot create duplicates;
- student cannot edit locked registration details.

### Email correction
- admin can request correction;
- new email must be verified;
- old value remains authoritative until verification;
- correction is audited;
- stable student UUID and assignment identity remain unchanged.

### Assignments
- minimum two verified eligible participants;
- no self-assignment;
- every participant appears exactly once as Mom;
- every participant appears exactly once as child;
- one closed cycle;
- atomic generation;
- freeze and lock enforced;
- no assignment mapping exposed to client or admin UI.

### Reveal
- reveal blocked before activation;
- schedule and manual activation call same operation;
- repeated activation is idempotent;
- assignments must be locked;
- reveal result derives from `auth.uid()`;
- student cannot request another student's result;
- response contains only child name and registration number;
- Mom identity is never returned.

### Notifications
- all successfully registered and verified students are queued;
- no reminder type is sent;
- reveal email contains secure link, not child identity;
- failed delivery retries;
- duplicate activation/retry does not duplicate logical notification;
- reveal remains active if email provider fails.

## Visual and accessibility tests

- desktop and mobile viewport review;
- keyboard navigation and visible focus;
- labels and accessible names;
- contrast;
- reduced-motion mode;
- WebGL disabled/failure fallback;
- scene loading does not block forms;
- Santa does not obscure CTA or content;
- no horizontal overflow;
- check layout shift and image/model loading.

## Definition of done

A phase is done only when:
1. its acceptance criteria pass;
2. required tests pass;
3. responsive and accessibility checks are performed;
4. no secrets or debug artifacts are committed;
5. documentation is updated;
6. the phase branch is pushed successfully;
7. the phase report is delivered.

Production readiness additionally requires a human security review of Supabase RLS, grants, Edge Functions, scheduler and secrets.
