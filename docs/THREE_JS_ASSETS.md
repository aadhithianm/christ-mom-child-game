# Three.js Asset Register and Performance Budget

This document records all 3D models, materials, textures, and performance budgets used by Christmas Child ([THREE_JS_WORLD.md](THREE_JS_WORLD.md), [PHASE_03_VILLAGE_SCENE.md](phases/PHASE_03_VILLAGE_SCENE.md)).

## Asset register

| Asset ID | Component | Source & Licence | Notes |
|---|---|---|---|
| `village-terrain` | `src/components/world/VillageEnvironment.tsx` | Original procedural Three.js geometry (repository-owned) | Snowy ground plane, snow path ring, distant rolling winter hills |
| `village-cottages` | `src/components/world/VillageEnvironment.tsx` | Original procedural Three.js geometry (repository-owned) | Cottages with pitched cranberry/forest roofs, snow caps, chimneys, emissive gold windows |
| `village-clock-tower` | `src/components/world/VillageEnvironment.tsx` | Original procedural Three.js geometry (repository-owned) | Square village clock tower used in `waiting` mode |
| `village-central-tree` | `src/components/world/VillageEnvironment.tsx` | Original procedural Three.js geometry (repository-owned) | Multi-tier evergreen tree with glowing gold star topper |
| `village-pine-trees` | `src/components/world/VillageEnvironment.tsx` | Original procedural Three.js `InstancedMesh` (repository-owned) | 14 instanced pine trees on desktop; 7 on mobile |
| `village-lanterns` | `src/components/world/VillageEnvironment.tsx` | Original procedural Three.js geometry (repository-owned) | 4 pathway lanterns on desktop; 2 on mobile |
| `village-snowfield` | `src/components/world/VillageEnvironment.tsx` | Original procedural Three.js `InstancedMesh` (repository-owned) | 90 snowflakes on desktop; 36 on mobile |
| `santa-sleigh-rig` | `src/components/world/SantaSleighRig.tsx` | Original procedural Three.js geometry (repository-owned) | Stylized red/gold sleigh, gift bag, waving Santa, 2–4 reindeer, gold trail, wax-sealed envelope |
| `village-static-svg` | `src/components/world/VillageStaticFallback.tsx` | Original inline SVG artwork (repository-owned) | Zero-dependency fallback for WebGL failure, reduced motion, and static mode |

No external third-party `.glb`, `.gltf`, HDRI, or copyrighted assets are fetched at runtime. No student, registration, or assignment data is embedded in any 3D asset.

## Performance budget

- **Bundle isolation:** `three`, `@react-three/fiber`, `@react-three/drei`, and `gsap` are lazy-loaded via `React.lazy(() => import('./VillageCanvas'))` into an async `VillageCanvas` chunk not preloaded in `index.html`. Admin, registration, and auth callback routes do not load 3D code.
- **Lights:** Strictly 3 scene lights (`hemisphereLight`, `directionalLight`, `pointLight`), with `shadows={false}`. Warm windows and lanterns use `emissive` materials instead of per-lantern real-time lights.
- **Instancing & frame updates:** Trees and snow particles use `InstancedMesh`. Per-frame snowfall motion mutates `THREE.Object3D` matrices inside `useFrame` with zero React state updates.
- **Flight choreography:** GSAP animates a single pass along `CatmullRomCurve3` (`~6.5s` landing entrance + envelope delivery, `~6.2s` distant waiting pass) and hides the sleigh on completion rather than running continuously.
- **Mobile reduction (`<= 768px`):** DPR capped at `[1, 1.25]`, antialiasing disabled, pine trees halved (`14 -> 7`), snow particles reduced (`90 -> 36`), stars halved (`240 -> 120`), reindeer reduced (`4 -> 2`), and pathway lanterns halved (`4 -> 2`).
- **Lifecycle pausing:** `frameloop="demand"` and GSAP `.paused(true)` activate automatically whenever `document.hidden` is true, the stage scrolls out of view (`IntersectionObserver`), `prefers-reduced-motion: reduce` is active, or the user selects **Static view**.
