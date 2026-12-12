import { useFrame } from '@react-three/fiber';
import { type RefObject, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { ScrollChoreographyState } from '../interactions';
import { getScenePalette } from './scenePalette';
import { computeWindowWarmth } from './scrollTimeline';

export interface LightingRigProps {
  lanternWarmthCount?: number;
  scrollRef?: RefObject<ScrollChoreographyState>;
}

/**
 * Budgeted 3-light winter atmosphere + moon disc aligned to tokens.css:
 * - Cool twilight hemisphere fill
 * - Crisp moonlight key directional light
 * - Warm golden doorstep & village point light scaled dynamically across 0.68..0.80
 */
export function LightingRig({ lanternWarmthCount = 0, scrollRef }: LightingRigProps) {
  const palette = useMemo(() => getScenePalette(), []);
  const warmLightRef = useRef<THREE.PointLight>(null);

  useFrame(() => {
    const light = warmLightRef.current;
    if (!light) {
      return;
    }
    const p = scrollRef?.current.smoothedProgress ?? 0;
    const scrollWarmth = scrollRef ? computeWindowWarmth(p) : 0.7;
    light.intensity = 0.65 + scrollWarmth * 2.15 + lanternWarmthCount * 0.75;
  });

  return (
    <>
      <hemisphereLight args={[palette.mutedSageHex, palette.deepForestHex, 0.85]} />
      <directionalLight color={palette.ivoryHex} intensity={1.12} position={[-6, 9, 7]} />
      <pointLight
        color={palette.warmGlowHex}
        decay={2}
        distance={13}
        intensity={0.65 + lanternWarmthCount * 0.75}
        position={[0, 1.85, 2.2]}
        ref={warmLightRef}
      />

      {/* Subtle moon disc high in northern night sky */}
      <mesh position={[-7.2, 7.6, -16]}>
        <circleGeometry args={[1.15, 28]} />
        <meshBasicMaterial color={palette.ivoryHex} opacity={0.9} transparent />
      </mesh>
    </>
  );
}
