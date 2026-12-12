# Three.js Asset Register and Performance Budget

This document records all 3D models, GLB inspection findings (`npx @gltf-transform/cli inspect`), materials, and performance budgets used by Christmas Child ([THREE_JS_WORLD.md](THREE_JS_WORLD.md), [LANDING_PAGE_ARCHITECTURE.md](LANDING_PAGE_ARCHITECTURE.md), [PHASE_03_VILLAGE_SCENE.md](phases/PHASE_03_VILLAGE_SCENE.md)).

## Phase 0 GLB Asset Inspection (`public/model/`)

All five `.glb` files in `public/model/` are original procedural geometry exported via `trimesh` (PBR color factors, 0 textures, 0 skeletal rigs/skins, 0 animation clips; total raw pack size **225,412 bytes / ~220.1 KB**).

| File | Bytes | Meshes | Triangles | Bounds (`bboxMin` → `bboxMax`, raw GLB space) | Materials | Key Named Nodes & Axes |
| --- | ---: | ---: | ---: | --- | --- | --- |
| `christmas_cottage.glb` | 19,484 | 22 | 572 | `[-1.608, -1.42, 0]` → `[1.608, 1.38, 3.33]` | 6 (`Warm cottage plaster`, `Weathered fieldstone`, `Dark stained wood`, `Soft winter snow`, `Brushed antique gold`, `Amber window glass`) | **Z-up** raw axes (`0..3.33`), front porch/pillars on `-Y`. **Separate window nodes:** `window_glass_-0.92`, `window_glass_0.92`, `lantern_glow` (`window_frame_*`, `window_mullion_*`, `front_door`, `door_handle`, `chimney`, `chimney_cap`). |
| `santa_sleigh.glb` | 56,704 | 22 | 5,372 | `[-1.263, -0.603, 0.105]` → `[1.49, 0.603, 2.58]` | 5 (`Warm walnut wood`, `Santa cranberry velvet`, `Dark stained wood`, `Brushed antique gold`, `Warm ivory fabric`) | **Z-up**, **forward = `+X`** (`raised_prow` `+1.49`, `gift_sack` at rear `-1.26`). Includes `seat_cushion`, `sack_tie`, `sack_ribbon`, `runner_-0.48`/`0.48`, `rivet_*`. |
| `santa_claus.glb` | 52,376 | 26 | 5,484 | `[-0.83, -0.44, 0.19]` → `[0.83, 0.34, 3.00]` | 7 (`Santa cranberry velvet`, `Warm skin`, `Ivory fur`, `Near-black details`, `Warm ivory fabric`, `Dark stained wood`, `Brushed antique gold`) | **Z-up**. Separate arm nodes for procedural wave only (`sleeve_1`, `forearm_1`, `cuff_1`, `hand_1`, `sleeve_-1`, `forearm_-1`), plus `head`, `beard_base`, `hat_crown`, `belt`. |
| `reindeer.glb` | 59,356 | 26 | 5,952 | `[-0.90, -0.37, 0.06]` → `[1.345, 0.32, 2.77]` | 5 (`Reindeer chestnut coat`, `Reindeer warm coat`, `Near-black details`, `Antler ivory`, `Brushed antique gold`) | **Z-up**, **forward = `+X`** (`nose` `+1.345`, `hindquarters` `-0.90`). **Separate head & leg nodes:** `head`, `muzzle`, `nose`, `neck`, `ear_*`, `eye_*`, `antler_main_*`, `leg_-0.48_-0.19`, `leg_-0.48_0.19`, `leg_0.42_-0.19`, `leg_0.42_0.19`, and four `hoof_*` meshes. |
| `snow_covered_pine.glb` | 37,492 | 19 | 3,632 | `[-0.90, -0.90, 0]` → `[0.90, 0.90, 3.775]` | 4 (`Dark stained wood`, `Deep evergreen needles`, `Soft winter snow`, `Brushed antique gold`) | **Z-up**. **Separate snow nodes:** `snow_layer_0`..`snow_layer_3`, separate from `evergreen_layer_0`..`3`, `trunk`, `tree_topper`, and `ornament_*`. |

### Normalization & Axis Notes

- Because all 5 `.glb` scenes originate from `trimesh` with **Z-up** (`bboxMin.z >= 0`), loading must normalize each asset once (`rotateX(-Math.PI / 2)` so `+Z` maps to `+Y` up and origin rests cleanly at `Y = 0`), preserving **`+X` forward** for `santa_sleigh.glb` and `reindeer.glb` and mapping `christmas_cottage.glb` front porch `-Y` to `+Z` camera-facing.
- Reindeer legs and head are separate nodes under `world`, not skinned joints; any leg gallop or head turn is strictly procedural rotation (or pivot-wrapped) and never claimed as skeletal animation.
- Hero delivery cottage vs. GLB cottage: while `christmas_cottage.glb` has separate `window_glass_*` meshes, it uses box walls without porch steps or a doorstep landing pad; Phase 2 will use a code-built hero house for closeup doorstep/window storytelling polish while normalizing `christmas_cottage.glb` for village houses.

## Scene Component Register

| Asset ID | Component | Source & Licence | Notes |
| --- | --- | --- | --- |
| `starter-glb-pack` | `public/model/*.glb` | Original procedural geometry (repository-owned, `ASSET_MANIFEST.json`) | Lazy-loaded at `${BASE_URL}model/<file>.glb`; procedural fallbacks render while streaming or on failure. |
| `procedural-textures` | `src/components/world/proceduralTextures.ts` | Repository-generated canvas maps (zero external files) | Tileable wood grain bump, roof shingle roughness, and cottage plaster bump |
| `village-terrain` | `src/components/world/SnowSystem.tsx` | Original procedural Three.js geometry (repository-owned) | Snowy ground plane, stone path, snow ground glints, multi-depth snow, distant hills |
| `village-houses` | `src/components/world/VillageHouses.tsx` | Procedural geometry + `christmas_cottage.glb` (repository-owned) | Hero house with animatable windows/doorstep; two-storey dormer house, long porch cabin, bell chapel, A-frame chalet, and GLB cottage arc using shared palette materials |
| `village-pine-trees` | `src/components/world/VillageTrees.tsx` | Procedural `InstancedMesh` + `snow_covered_pine.glb` | Instanced multi-tier spruce/fir/sapling conifers (with per-instance tint jitter & separate snow mantles), instanced bare winter trees, and normalized GLB pines |
| `village-lanterns` | `src/components/world/VillageEnvironment.tsx` | Original procedural Three.js geometry (repository-owned) | Pathway lanterns (`west`, `east`) with toggleable emissive warmth. |
| `village-snowfield` | `src/components/world/SnowSystem.tsx` | Original procedural Three.js `InstancedMesh` (repository-owned) | 80 snowflakes on desktop; 36 on mobile. |
| `santa-sleigh-rig` | `src/components/world/SantaSleighRig.tsx` | `santa_sleigh.glb` + `santa_claus.glb` + `reindeer.glb` + fallbacks | Scrubbed flight path, procedural arm wave, gold trail, doorstep gift/envelope. |
| `village-static-svg` | `src/components/world/VillageStaticFallback.tsx` | Original inline SVG artwork (repository-owned) | Instant poster / WebGL-unavailable / static toggle artwork. |

No external third-party `.glb`, `.gltf`, HDRI, or copyrighted assets are fetched at runtime. No student, registration, or assignment data is embedded in any 3D asset.

## Performance Budget

- **Bundle isolation:** `three`, `@react-three/fiber`, `@react-three/drei`, and `gsap` are lazy-loaded via `React.lazy(() => import('./VillageCanvas'))` into an async `VillageCanvas` chunk not preloaded in `index.html`. Admin, registration, reveal, and auth routes do not mount the village canvas.
- **Lights & draw calls:** Budget <= ~120 draw calls, strictly capped light rig (cool moonlight + doorstep/window spill + sleigh accent), `shadows={false}` on mobile.
- **Mobile reduction (`<= 768px`):** DPR capped at `[1, 1.25]`, antialiasing disabled, reduced snowflake and reindeer counts, zero bloom or depth of field.
- **Lifecycle pausing & fallback:** `frameloop="demand"` renders only on demand when `document.hidden`, off-screen (`compact`), or `prefers-reduced-motion` is active; `webglcontextlost` swaps cleanly to `VillageStaticFallback`.
