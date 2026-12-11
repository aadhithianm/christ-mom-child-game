# Design System — Christmas Child

## Creative direction

Create a premium, storybook Christmas experience: cinematic, warm, tactile and emotionally clear. Think of the craft of a carefully art-directed holiday film or a high-quality Christmas greeting—not a generic SaaS template.

The visual language should be elegant and restrained:
- deep forest/emerald green;
- warm ivory paper;
- antique gold details;
- cranberry accents used sparingly;
- snowy night atmosphere;
- warm window light and candle-like illumination.

Suggested tokens (adjust only with a documented design rationale):
- Forest: `#12372A`
- Deep forest: `#09251D`
- Gold: `#D6AD60`
- Ivory: `#F8F2E7`
- Cranberry: `#8D2638`
- Muted sage: `#9DA99F`

Typography:
- Display/serif: Cormorant Garamond or a close, licensed alternative.
- UI/body: DM Sans or a close, licensed alternative.
- Registration numbers: DM Mono or a clear monospace.
Load fonts efficiently and include robust fallbacks.

## Visual hierarchy

- One clear primary action per screen.
- Generous whitespace.
- Strong typography and readable contrast.
- Real content, meaningful labels and clear statuses.
- Use decorative framing only where it supports the Christmas story.
- Keep admin tables dense enough for work but not cramped.
- Use consistent spacing, radii, shadows and interaction states.

## Santa narrative

Santa travels in a flying sleigh with reindeer through the Christmas village. He delivers short contextual messages at meaningful moments.

Suggested message map:
- Landing: “Ho Ho Ho! A little Christmas magic is waiting.”
- Registration: “Let's get you on the nice list!”
- Confirmation: “You're officially part of the magic!”
- Email sent: “Check your inbox, my friend!”
- Waiting: “Your surprise is being prepared.”
- Authentication: “Let's make sure it's really you.”
- Reveal: “Your Christmas Child is waiting!”
- Student dashboard: “Your mission is to make someone smile.”
- Admin overview: “Let's make this Christmas wonderful.”
- Student management: “Every name matters.”
- Reveal control: “Everything is ready for the big reveal.”
- Notifications: “Every message must reach its destination.”

Messages are supportive, brief and skippable. Do not let Santa cover form fields, obscure controls or block task completion. Avoid repetitive popups. Santa should not appear on every screen merely for decoration.

## Motion language

- Sleigh: smooth, gently eased flight; no erratic motion.
- Snow: slow, varied depth; avoid dense visual noise.
- Lights: subtle flicker, never aggressive flashing.
- Envelope: one clear delivery and open sequence.
- Gift reveal: deliberate anticipation, ribbon release, lid opening, warm light and name reveal.
- Page transitions: short and skippable.
- Respect `prefers-reduced-motion`; provide static compositions and disable continuous motion.
- Pause animation when tab is hidden or scene is off-screen.
- No autoplay audio. If sound is ever added, it must be opt-in with visible controls.

## 3D usage by route

- Landing: full village scene and Santa sleigh.
- Registration/confirmation/email: small, low-cost decorative scene or static art; form remains primary.
- Waiting dashboard: village square and clock, optionally reduced scene.
- Authentication callback: simple lightweight status UI; no heavy 3D dependency.
- Reveal: dedicated gift scene, loaded on demand.
- Student dashboard: static gift illustration or lightweight replay.
- Admin: no large 3D canvas. Use restrained Christmas details only.

## Responsive behaviour

Desktop:
- cinematic wide composition;
- Santa may cross the hero area;
- forms and content remain in a readable column.

Mobile:
- use a simplified camera or pre-rendered/2D fallback;
- reduce particle count and model complexity;
- keep CTA and forms visible without waiting for 3D;
- prevent horizontal overflow;
- avoid overlays that cover controls.

## Accessibility

- Semantic HTML and labelled inputs.
- Keyboard-accessible controls and visible focus.
- Sufficient colour contrast.
- Never communicate status through colour alone.
- Text content must remain HTML, not baked into textures.
- Support reduced motion.
- Provide meaningful loading and error states.
