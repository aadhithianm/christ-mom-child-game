# UX Specification — Student and Admin Screens

## Shared shell

- Consistent Christmas Child wordmark.
- Responsive navigation.
- Clear page title and primary action.
- Santa message card appears only when relevant and can be dismissed.
- All content remains accessible without the 3D canvas.
- Clear loading, empty, error, success and expired states.

## Student routes

### `/` Landing
Hero: snowy village, Santa's sleigh crossing the sky, concise headline and primary CTA `Find Your Christmas Child`. Include event information and registration status. CTA changes appropriately when registration closes.

### `/register`
Two inputs only: registration number and email. Explain eligibility briefly. Do not ask for student name; derive it from seed data. Show field validation and server errors without leaking seed-list membership.

### Registration confirmation
Show verified student name only after successful backend response. State registration is locked. Do not show assignment or reveal identity.

### Email sent
Show destination email in masked form where appropriate, link expiry guidance and resend cooldown. Avoid revealing account existence in generic error paths.

### `/auth/callback`
Show verifying, success, expired and failed states. Keep lightweight.

### Waiting dashboard
Show registration status, event state and countdown to configured reveal. Countdown is informational only. No child identity or assignment data.

### `/reveal`
Require authenticated session and backend confirmation of active reveal. Play gift animation, then display only assigned child's name and registration number. Include replay control. Explain Mom identity remains secret until gift day.

### Student dashboard
Show own child's details after reveal, gift exchange information and safe sign-out. Never show Mom or other students' assignments.

## Admin routes

### `/admin`
Operational overview: eligible, registered, verified, pending, assignment state, reveal state and notification counts. No assignment relationships.

### `/admin/students`
Search registrations. Show reg no, name, email, eligibility, registration and verification status. Email correction requires pending verification and audit. No assignment columns.

### `/admin/assignments`
Show participant freeze, generation, validation and lock status only. Never show mapping or export.

### `/admin/reveal`
Configure date/time/timezone, automatic schedule and manual activation. Clearly show irreversible activation status. Both activation paths call same backend operation.

### `/admin/notifications`
Sent, pending and failed counts, retry controls and provider delivery status. No assignment data. No reminder campaign.

### `/admin/audit`
Filter by date, actor and action. Show operational changes, not assignment relationships.

## State-driven landing page

- Before registration: “A Little Christmas Magic Is Waiting”
- Registration closed: “The Secret Is Being Prepared”
- Before reveal: “Your Surprise Is Almost Here”
- After reveal: “The Wait Is Over!”

Do not infer event state from browser time. Fetch event settings from backend.

## Interaction quality

- Forms remain usable while 3D loads.
- Every button has a real action.
- No decorative disabled controls.
- Errors explain recovery.
- Destructive/irreversible actions require confirmation and clear status.
- Admin tables support loading, empty, error and pagination states.
