# Landing Page Three-Layer Architecture & Mobile Navigation

## 1. Three-Layer Separation on `/`

| Layer | Directory / Files | Ownership & Boundaries |
| --- | --- | --- |
| **World** | [`src/components/world/`](../src/components/world/) (`VillageCanvas.tsx`, `LightingRig.tsx`, `SnowSystem.tsx`, `EnvelopeScene.tsx`, `CameraRig.tsx`, `VillageEnvironment.tsx`, `SantaSleighRig.tsx`, `glbAssets.ts`, `VillageStaticFallback.tsx`) | Persistent full-viewport `variant="immersive"` 3D stage on `/`, lazy-loaded GLB models (`christmas_cottage.glb`, cloned `snow_covered_pine.glb` foreground pines, `santa_sleigh.glb`, `santa_claus.glb`, `reindeer.glb`), budgeted 3-light rig + moon disc, ACESFilmic tone mapping, camera keyframes + mouse parallax, interactive raycast props (lanterns, central tree, sleigh), 3D envelope scene, bounded snowfall/trails, and static WebGL fallback. |
| **Interaction** | [`src/components/interactions/`](../src/components/interactions/) (`ChristmasInteractionProvider.tsx`, `InteractionPreferences.tsx`, `interactionContext.ts`, `interactions.css`) | Viewport-normalized desktop pointer target (`-1..1` across all scroll heights), touch capability detection, `prefers-reduced-motion`, explicit Calm mode toggle (`InteractionPreferences`), scroll choreography refs (`0..1`), playful discrete state (warmed lanterns, tree chimes, sleigh waves), bounded click/CTA sparkle bursts, and hover/`focus-visible` twinkle feedback. Continuous values live in mutable refs (zero React state updates per animation frame). |
| **Story** | [`src/components/landing/`](../src/components/landing/) (`LandingChapters.tsx`, `LandingHero.tsx`, `RegistrationChapter.tsx`, `WaitingChapter.tsx`, `UnwrapChapter.tsx`, `ScrollChapterObserver.tsx`, `landing.css`) + [`LandingPage.tsx`](../src/pages/LandingPage.tsx) | Four modular floating semantic HTML chapters (`Invitation` 0–25%, `Join the Magic` 25–55%, `The Waiting` 55–80%, `The Unwrap` 80–100%) layered cleanly above the 3D scene with dark-forest readability scrims, keyboard-accessible interactive village controls, backend-driven event status, primary/secondary CTAs, and dismissible Santa dispatch card. |

## 2. Transform Ownership & Priority

1. **Story / Browser:** Native scrolling remains untouched (`ScrollChapterObserver` attaches a passive scroll listener + `requestAnimationFrame`).
2. **CameraRig:** Sole owner of `camera.position` and `camera.lookAt`, smoothly damping across chapter keyframes.
3. **SantaSleighRig (`SleighPointerController`):** Sole owner of the coherent Santa + sleigh + reindeer formation transform.
   - Desktop mouse pointer subtly damps sleigh X/Y/yaw/bank within safe viewport bounds (`±1.6` X, `±0.7` Y), attenuated to `0.35x` during active scrolling.
   - Blends cleanly back to autonomous cruise hover after `2.6s` of pointer inactivity.
   - Touch devices keep autonomous flight without fake mouse tracking.
   - Proximity greeting waves are cooldown-gated (`5.5s`) with enter/exit hysteresis (`0.34` / `0.56`).
4. **Decorative Effects:** Bounded `instancedMesh` trail (`24` desktop / `12` mobile) and capped DOM click bursts (max `5`, `700ms` TTL) excluding buttons, links, inputs, navigation, and text selections. Disabled cleanly under `prefers-reduced-motion`.

## 3. Integrated `.glb` Starter Assets & Documented Limitations

Located in [`public/model/`](../public/model/ASSET_MANIFEST.json) and loaded lazily via Three.js `GLTFLoader` at `${import.meta.env.BASE_URL}model/<file>.glb`:

- `santa_sleigh.glb` (22 meshes, 0 animations, 0 skins)
- `santa_claus.glb` (26 meshes, 0 animations, 0 skins — procedural rotation applied to named arm node `forearm_1` / `sleeve_1`, **not** skeletal rigging)
- `reindeer.glb` (26 meshes, 0 animations, 0 skins)
- `christmas_cottage.glb` (22 meshes, 0 animations, 0 skins)
- `snow_covered_pine.glb` (19 meshes, 0 animations, 0 skins)

Every asset falls back cleanly to lightweight procedural geometry while streaming or if GLB fetch/WebGL is unavailable (e.g., restricted environments or JSDOM tests).

## 4. Mobile Bottom Navigation ([`MobileBottomNav.tsx`](../src/components/layout/MobileBottomNav.tsx)) & Overflow Menu

- Rendered inside `StudentShell` below `48rem` (`768px`) only; hidden on desktop (`>= 48rem`) and never rendered on `/admin/*`.
- No mobile hamburger menus on student or admin headers:
  - Student mobile navigation uses a compact, slim fixed bottom bar with primary destinations (`Home`, `Register`/`Status`/`My Child`, `Dashboard`/`Reveal`) plus a quiet **More** overflow menu button rendered only when additional destinations exist (`Reveal`, `Registration Status`).
  - Admin mobile navigation (< `64rem`) shows core links inline (`Overview`, `Students`, `Assignments`) with a **More** overflow menu button for `Reveal`, `Notifications`, `Audit`, and `Student View`.
- Uses existing routes only without inventing new routes or exposing assignment/Mom details.
- Adapts cleanly to `authStatus` (`loading` suppresses `More` and shows `Home` & `Dashboard`; `authenticated` -> `Home`, `My Child`, `Reveal` + `More`; `unverified`/session registered -> `Home`, `Status`, `Dashboard` + `More`; closed registration -> `Home`, `Dashboard`, `Reveal` + `More`).
- Honours `env(safe-area-inset-bottom)`, adds matching footer padding on mobile viewports, hides while virtual-keyboard text inputs/selects hold focus, meets `44x44px` minimum targets, marks active links with `aria-current="page"`, and suppresses transitions under `prefers-reduced-motion`.
