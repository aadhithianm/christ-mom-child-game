# Implementation Roadmap

Build in order. Do not start a later phase while its prerequisite is unstable.

| Phase | Name | Main deliverable | Git branch |
|---|---|---|---|
| 01 | Repository foundation | Vite/React/TS, scripts, CI, route shell | `feature/phase-01-foundation` |
| 02 | Design system and UX shell | Tokens, typography, components, responsive layouts | `feature/phase-02-design-system` |
| 03 | Christmas village and Santa | R3F village, sleigh, Santa message delivery, fallbacks | `feature/phase-03-village-scene` |
| 04 | Registration | Seed validation flow, registration UI, confirmation and email-sent states | `feature/phase-04-registration` |
| 05 | Auth and student dashboard | Magic link, callback, waiting dashboard, private session | `feature/phase-05-student-auth` |
| 06 | Admin foundation | Admin auth, overview, student management, audit surfaces | `feature/phase-06-admin` |
| 07 | Assignment engine | Atomic cycle generation, validation, freeze and lock | `feature/phase-07-assignments` |
| 08 | Reveal and notifications | Scheduler/manual activation, gift reveal, email outbox/retries | `feature/phase-08-reveal` |
| 09 | Hardening and deployment | Security review, E2E, performance, GitHub Pages production | `feature/phase-09-hardening` |

## Phase dependencies

- Phase 01 before all others.
- Phase 02 before polished page implementation.
- Phase 03 can be developed alongside backend planning but must integrate after shared design tokens exist.
- Phase 04 requires trusted registration backend design.
- Phase 05 depends on registration and Supabase Auth.
- Phase 06 depends on admin role/security model.
- Phase 07 depends on frozen participant and verified registration model.
- Phase 08 depends on locked assignments and notification outbox.
- Phase 09 requires all critical flows.

## Definition of phase completion

Use `docs/TESTING_AND_ACCEPTANCE.md` and the phase-specific file. Every phase ends with a verified GitHub branch push and a report.
