# Phase 07 — Assignment Engine

## Objective
Implement random circular one-to-one assignments with strict invariants.

## Tasks
- Freeze participant list.
- Require at least two eligible, registered and verified participants.
- Generate shuffled circular permutation atomically.
- Validate no self assignment.
- Validate each student appears exactly once as Mom and once as child.
- Persist assignment set transactionally.
- Lock assignments only after validation.
- Prevent regeneration after lock through normal admin operation.
- Keep mapping inaccessible to student and admin app roles.
- Add controlled audited withdrawal resolution process.

## Exit criteria
- invariant tests pass over varied participant counts;
- concurrent generation cannot create duplicate assignment set;
- locked assignments cannot be silently changed;
- admin UI exposes status only;
- phase branch pushed and reported.
