# Implementation Plan — Full-Page Interactive 3D Homepage (Christmas Child)

## Vision & Product Alignment
Shift the homepage (`/`) from a card-contained 3D viewport into a **full-bleed, scroll-choreographed 3D winter village experience** where the village fills the viewport background while floating semantic HTML Story chapters, playable seasonal micro-interactions, and non-blocking registration CTAs engage students cleanly without clutter or performance regression.

Non-negotiable safeguards preserved:
- Zero assignment or Mom/Child identity data exposed on `/`, in GLB metadata, or before backend reveal activation.
- Instant HTML availability: primary CTA (`Find Your Christmas Child`), status, and navigation remain interactive immediately regardless of WebGL load speed.
- Complete fallback under WebGL failure or `prefers-reduced-motion: reduce`.
- Supabase production backend deployment follows directly after this 3D World upgrade (migrations `202612120001`–`0006`, Edge Functions, `iamsanta` admin provisioning, SMTP/hooks, and GitHub Pages verification).

---

## Stage 1 — Full-Viewport Persistent 3D World Architecture
- **Full-Bleed Stage (`100svh` sticky/fixed backdrop on `/` only):**
  - Upgrade `ChristmasWorldScene` with a `variant="immersive"` prop rendered on `/` while retaining `variant="compact"` for static/preview cards if needed and keeping inner routes (`/register`, `/dashboard`, `/admin/*`) lightweight.
  - Add smooth vignette scrim (`linear-gradient` forest-to-transparent edge legibility overlay — calibrated dark forest `#09251d` readability mask, never neon gradients) behind floating editorial Story panels so WCAG AA contrast (`>= 4.5:1`) holds across snow highlights and night sky.
- **Cinematic Chapter Scroll Choreography (`CameraRig.tsx` + GSAP ScrollTrigger / Lenis-free native scroll):**
  - Keep native browser scrolling untouched; drive normalized `scrollRef.progress` across 4 vertical 90–110svh story zones:
    1. **0–25% (`Invitation`)**: Wide snow valley overview framing cottage, illuminated tree, stars, and sleigh arrival arc.
    2. **25–55% (`Join the Magic`)**: Smooth glide alongside the snow-covered cottage (`christmas_cottage.glb`) glowing warm amber through window panes; registration step markers appear cleanly.
    3. **55–80% (`The Waiting`)**: Orbit near the central pine tree (`snow_covered_pine.glb`) and floating sealed dispatch envelope preview.
    4. **80–100% (`The Unwrap`)**: Final close framing the gift pedestal & final CTA cleanly above the footer and slim `MobileBottomNav`.

## Stage 2 — Playable Student Micro-Interactions (No Game Gating)
Design small, tactile, optional seasonal interactions directly inside `/` so students enjoy exploring while waiting or before registering:
1. **Interactive Village Lanterns & Cottage Windows:**
   - Hovering or tapping 3D pathway lanterns / cottage windows toggles warm candlelit intensity smoothly (`emissiveIntensity` bump) and reveals tiny seasonal Story captions in an `aria-live="polite"` toast/pill.
2. **Playful Tree Ornaments ("Shake / Chime a Bauble"):**
   - Raycast clicks on `snow_covered_pine.glb` gold ornaments trigger a soft physics pendulum wobble (`gsap.to` damped spring) + brief golden sparkle burst.
3. **Sleigh Bell Trail & Snowball Toss / Flurry Burst:**
   - Desktop pointer guides sleigh inertia (`SantaSleighRig`) seamlessly across open sky space; background clicks/taps in clear winter sky trigger a crisp bounded snowflake burst + gentle sleigh lantern glow pulse.
4. **Student Play Progress / Interactive Keepsake Counter (Optional Pure Client Feedback):**
   - Lightweight ephemeral counter on `/` (`"3 of 5 village lanterns lit"`) giving tactile feedback without persisting fake leaderboard stats, blocking CTAs, or touching backend PII.

## Stage 3 — Visual Polish, Mobile Touch & Strict Budgets
- **GPU & Mobile Budgets:**
  - Cap DPR (`[1, 1.25]` mobile, `[1, 1.75]` desktop), zero realtime shadow maps, strict 3-light rig (`hemisphere` + moonlight `directional` + warm sleigh/tree `pointLight`).
  - Automatic pause on `document.hidden`, WebGL context-loss recovery + `VillageStaticFallback` illustration.
  - Full-page interactive mode automatically shifts to calm multi-section editorial dark-forest cards when `prefers-reduced-motion: reduce` is active or WebGL is unsupported.
- **Safe Responsive Layering:**
  - Floating Story cards stay single-column or offset (`max-width: 34rem`) so the hero 3D focal point (tree, cottage, sleigh) remains unobstructed on both `1440x900` desktop and `390x844` mobile above the slim `MobileBottomNav` + optional `More` menu.

## Stage 4 — Verification & Supabase Production Rollout (Next After Sign-In)
1. **3D Upgrade Verification:**
   - Add unit/integration tests for immersive layout landmarks, ornament/lantern click fallback, contrast scrims, zero assignment leaks, reduced-motion static chapters, `npm run lint`, `typecheck`, `test`, `build`.
   - Visual viewport inspection across desktop & mobile (once browser automation or preview URL is opened).
2. **Production Supabase Deployment (via Supabase Plugin):**
   - Apply SQL migrations `202612120001` through `202612120006` sequentially.
   - Deploy all 6 Edge Functions (`register-student`, `resend-magic-link`, `admin-email-correction`, `confirm-email-change`, `activate-reveal`, `dispatch-notifications`) + configure secrets (`SITE_URL`, `ALLOWED_ORIGINS`, `REVEAL_SCHEDULER_SECRET`, optional `EMAIL_SEND_HOOK_URL`).
   - Provision `iamsanta@admin.christmaschild.local` in Supabase Auth + grant `public.admin_roles` + configure GitHub Pages repository variables & verify live deployment.
