# Christmas Child — Cinematic Starter GLB Pack

Five original procedural GLB assets are included:

- `santa_sleigh.glb` — sleigh, gold runners, seat and gift sack.
- `santa_claus.glb` — Santa character assembled from named meshes.
- `reindeer.glb` — reindeer with separate body parts, antlers, legs and harness.
- `christmas_cottage.glb` — snow-covered cottage with warm windows and lantern.
- `snow_covered_pine.glb` — layered snow-covered evergreen with ornaments.

## Technical notes

- Binary glTF 2.0 (`.glb`).
- PBR materials with base color, metallic and roughness factors.
- Approximate meter scale; inspect and adjust scale in the application.
- Original procedural geometry; no third-party model or texture assets.
- Santa and reindeer are **not rigged** and contain no animation clips. Animate named meshes or rig them in Blender before production animation.
- No texture maps are bundled; materials are color/material-factor based.

## React Three Fiber usage

```tsx
import { useGLTF } from '@react-three/drei';

export function Sleigh() {
  const { scene } = useGLTF('/models/santa_sleigh.glb');
  return <primitive object={scene} />;
}

useGLTF.preload('/models/santa_sleigh.glb');
```

Copy the five `.glb` files into `public/models/`. Use one cloned scene instance per repeated object, or use `SkeletonUtils.clone` when working with skinned models. These assets are a cohesive visual prototype, not final photorealistic production models.
