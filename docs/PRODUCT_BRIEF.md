# Product Brief — Christmas Child

## Product vision

Christmas Child is a private, student-focused Secret Santa experience presented as a magical Christmas journey. Its signature narrative is Santa Claus travelling through a snowy village in a flying sleigh, delivering short messages and eventually bringing the student to a gift reveal.

The product combines:
- a polished, story-led student experience;
- a reliable registration and authentication workflow;
- a private, one-to-one circular assignment system;
- a carefully controlled reveal;
- a practical admin console that does not expose assignment mappings.

## Users

### Student
Can register, authenticate, see their own registration status, receive a reveal notification and view only their own assigned child's name and registration number after reveal activation.

### Event administrator
Can manage registrations, eligibility, email correction, assignment generation/validation/locking, reveal scheduling/activation, notification delivery and audit history. The admin application must not show assignment relationships.

### Infrastructure owner
A Supabase project/database owner or service-role holder is privileged and may inspect raw database data. UI restrictions and RLS do not protect against this threat. Stronger confidentiality requires a separate key-management model and a deliberate threat-model upgrade.

## Registration

Only two student inputs:
1. Registration number
2. Email address

A preloaded seed list contains registration number, student name and eligibility. Backend verifies the registration number and obtains the name. Do not reveal whether arbitrary registration numbers exist to unauthorised users.

Successful registration is unique and locked. Student cannot edit registration number or email. Admin correction of email must:
1. validate the new address is unique;
2. store it as pending;
3. send verification to the new address;
4. finalise only after verification;
5. write an audit record.

Keep the student's stable identity/UUID and assignment identity unchanged during email correction.

Send immediate registration confirmation. Use magic-link authentication for private access. Do not expose private content before authentication.

## Assignment rules

- Use a randomized one-to-one circular permutation (random derangement).
- Every eligible participant is exactly one Mom and exactly one Child.
- No student is assigned to themselves.
- Every child has exactly one Mom; every Mom has exactly one child.
- Require at least two eligible, registered, verified participants.
- Freeze participant list before generation.
- Generate atomically in a database transaction/RPC.
- Validate all invariants before locking.
- Lock assignments before reveal.
- Withdrawals after draw require controlled, audited resolution; never silently regenerate.

## Reveal rules

- Registration confirmation is immediate; reveal is separate.
- Support scheduled automatic activation and manual admin override.
- Both call the same backend activation operation.
- Activation is idempotent; repeated calls do not duplicate notification jobs or roll back state.
- Reveal requires assignments to be locked.
- After activation, send one individual reveal notification to every successfully registered and email-verified student.
- No reminder emails.
- Reveal email contains a secure link only, not child identity.
- Student must authenticate to retrieve the result.
- Student sees only their own assigned child's name and registration number.
- Mom identity remains secret until the official gift exchange.

If some emails fail, reveal remains active. Retry failed delivery without creating duplicate logical notifications.

## Event lifecycle

1. Registration opens.
2. Registration closes and participant list freezes.
3. Resolve incomplete/unverified registrations.
4. Generate random circular assignment.
5. Validate the complete one-to-one cycle.
6. Lock assignments.
7. Configure reveal timestamp and event timezone.
8. Reveal activates automatically at scheduled time or manually.
9. Queue individual reveal notifications.
10. Students authenticate and view their own child.
11. Mom identities are revealed at the official gift exchange, outside this application's student reveal flow unless a later requirement explicitly changes it.

## Email types

### Registration confirmation
Subject: `Your Christmas journey has begun!`
Welcome the student by verified name, confirm successful registration and explain that the secret remains hidden until the official reveal.

### Reveal notification
Subject: `Your Christmas Child is waiting for you!`
Personalise with the student's name and provide a secure link. Do not include child identity.

No reminders.

## Event configuration

- Event name
- Registration open/closed state
- Assignment state
- Reveal date/time
- IANA timezone, e.g. `Asia/Kolkata`
- UTC storage for timestamps
- Automatic schedule plus manual override
- Notification delivery status

## Product success

A student can register and authenticate securely; the assignment is valid and locked; reveal activates exactly once; each verified participant receives an individual secure notification; and no student or event admin UI can enumerate assignment relationships.
