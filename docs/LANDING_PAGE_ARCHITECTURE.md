# Landing Page Three-Layer Architecture & Mobile Navigation

## 1. Three-Layer Separation on `/`

| Layer | Directory / Files | Ownership & Boundaries |
| --- | --- | --- |
| **World** | [`src/components/world/`](../src/components/world/) (`VillageCanvas.tsx`, `scenePalette.ts`, `scrollTimeline.ts`, `LightingRig.tsx`, `SnowSystem.tsx`, `CameraRig.tsx`, `VillageEnvironment.tsx`, `VillageHouses.tsx`, `VillageTrees.tsx`, `SantaSleighRig.tsx`, `glbAssets.ts`, `VillageStaticFallback.tsx`) | Persistent full-viewport `variant="immersive"` 3D stage on `/` rendered above an instant static village poster layer (`cc-world-poster-layer`) that fades cleanly once the `<Canvas>` initializes and falls back automatically on `webglcontextlost`. Uses `scenePalette.ts` tokens, `scrollTimeline.ts` pure story evaluators, Z-up-to-Y-up normalized GLBs (`christmas_cottage.glb`, `snow_covered_pine.glb`, `santa_sleigh.glb`, `santa_claus.glb`, `reindeer.glb`), code-built `HeroDeliveryHouse`, four varied village silhouettes + multi-size instanced evergreens/bare trees, doorstep gift proxy hit target, and 3-click Santa -> `/admin` navigation shortcut (always guarded by `AdminAuthGuard`). |
| **Interaction** | [`src/components/interactions/`](../src/components/interactions/) (`ChristmasInteractionProvider.tsx`, `InteractionPreferences.tsx`, `interactionContext.ts`, `interactions.css`) | Viewport-normalized desktop pointer target (`-1..1`), touch capability detection, `prefers-reduced-motion`, explicit Calm mode toggle (`InteractionPreferences`), raw/smoothed scroll choreography refs (`progress`, `smoothedProgress`), discrete village state, and bounded click/CTA bursts. Continuous values live in mutable refs (zero React state updates per animation frame). |
| **Story** | [`src/components/landing/`](../src/components/landing/) (`LandingChapters.tsx`, `LandingHero.tsx`, `RegistrationChapter.tsx`, `WaitingChapter.tsx`, `UnwrapChapter.tsx`, `VillageActionsDock.tsx`, `ScrollChapterObserver.tsx`, `landing.css`) + [`LandingPage.tsx`](../src/pages/LandingPage.tsx) | Four tall editorial HTML chapters (`>= 500svh` scroll depth: `Invitation` 0–25%, `Join the Magic` 25–55%, `The Waiting` 55–80%, `The Unwrap` 80–100%) with `IntersectionObserver` reveals, thin right-hand `--p` gold progress rail, bottom `Scroll` cue (`p < 0.02`), visually hidden `Story chapters` `<nav>` landmark, keyboard-focusable `VillageActionsDock` mirroring every 3D click interaction, backend-driven CTAs, and dismissible Santa dispatch card. |

## 2. Transform Ownership & Scroll Choreography

1. **Story / Browser (`ScrollChapterObserver`):** Native scrolling remains untouched. `ScrollChapterObserver` writes only raw `0..1` `scrollRef.current.progress` and discrete `activeChapter`.
2. **`ScrollSceneCoordinator` (inside `VillageCanvas`):** Runs first in R3F `useFrame` to smooth `smoothedProgress` toward `progress` (`~6/s`, instant under `prefers-reduced-motion`) and updates CSS `--p` and `.cc-scroll-started` without React state updates.
3. **`CameraRig`:** Sole owner of `camera.position`, `camera.lookAt`, and portrait FOV scaling across the 4-chapter path, smoothly blending gaze toward sleigh entry (`0.24–0.48`) and gift landing (`0.54–0.72`).
4. **`SantaSleighRig`:** Sole owner of the coherent Santa + sleigh + reindeer formation and doorstep gift box (`0.25–0.50` sleigh arrival, `0.55–0.66` gift release to doorstep, `0.68–0.80` hover poise while hero house windows warm, `0.78–1.00` departure). `Replay sleigh` smooth-scrolls `/` directly to the drop point (`p = 0.62`).
5. **`HeroDeliveryHouse` (`VillageEnvironment`):** Sole owner of foreground cottage window & doorstep warmth driven smoothly across `0.68–0.80`.

## 3. Integrated `.glb` Starter Assets & Documented Limitations

Located in [`public/model/`](../public/model/ASSET_MANIFEST.json), inspected via `npx @gltf-transform/cli inspect`, and normalized once (`rotateX(-PI/2)` to Y-up, resting at `Y = 0`) in [`glbAssets.ts`](../src/components/world/glbAssets.ts):

- `santa_sleigh.glb` (56.7 KB, 22 meshes, 5,372 tris, forward `+X`, 0 animations/skins)
- `santa_claus.glb` (52.4 KB, 26 meshes, 5,484 tris, procedural rotation on `forearm_1`/`sleeve_1`, 0 animations/skins)
- `reindeer.glb` (59.4 KB, 26 meshes, 5,952 tris, forward `+X`, separate head/leg meshes, 0 animations/skins)
- `christmas_cottage.glb` (19.5 KB, 22 meshes, 572 tris, separate window glass meshes, used for village houses while foreground hero uses code-built `HeroDeliveryHouse`)
- `snow_covered_pine.glb` (37.5 KB, 19 meshes, 3,632 tris, separate `snow_layer_*` meshes, 0 animations/skins)

## 4. Mobile Bottom Navigation ([`MobileBottomNav.tsx`](../src/components/layout/MobileBottomNav.tsx)) & Overflow Menu

- Rendered inside `StudentShell` below `48rem` (`768px`) only; hidden on desktop (`>= 48rem`) and never rendered on `/admin/*`.
- Uses compact fixed bottom bar with primary routes (`/`, `/register`, `/register/status`, `/dashboard`, `/reveal`) plus a `More` overflow popover when extra destinations exist, adapting cleanly to `authStatus` and public event state.
- Honours `env(safe-area-inset-bottom)`, hides while virtual-keyboard inputs hold focus, maintains `>= 44x44px` tap targets, marks `aria-current="page"`, and respects `prefers-reduced-motion`.
