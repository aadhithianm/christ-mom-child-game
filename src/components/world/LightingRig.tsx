import { useFrame } from '@react-three/fiber';
import { type RefObject, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { ScrollChoreographyState } from '../interactions';
import { getRadialGlowTexture } from './radialGlowTexture';
import { getScenePalette } from './scenePalette';
import { computeWindowWarmth } from './scrollTimeline';

export interface LightingRigProps {
  lanternWarmthCount?: number;
  enableHeroShadow?: boolean;
  scrollRef?: RefObject<ScrollChoreographyState>;
}

/**
 * Budgeted winter night lighting rig aligned to tokens.css:
 * - Cool twilight hemisphere fill
 * - Crisp moonlight directional light (soft shadow around HeroDeliveryHouse on desktop only)
 * - Warm golden doorstep & window spill point light scaled across 0.68..0.80
 * - Moon disc + subtle radial night halo
 */
export function LightingRig({
  lanternWarmthCount = 0,
  enableHeroShadow = false,
  scrollRef,
}: LightingRigProps) {
  const palette = useMemo(() => getScenePalette(), []);
  const glowMap = useMemo(() => getRadialGlowTexture(), []);
  const warmLightRef = useRef<THREE.PointLight>(null);

  useFrame(() => {
    const light = warmLightRef.current;
    if (!light) {
      return;
    }
    const p = scrollRef?.current.smoothedProgress ?? 0;
    const scrollWarmth = scrollRef ? computeWindowWarmth(p) : 0.7;
    light.intensity = 0.6 + scrollWarmth * 2.35 + lanternWarmthCount * 0.75;
  });

  return (
    <>
      <hemisphereLight args={[palette.mutedSageHex, palette.deepForestHex, 0.82]} />
      <directionalLight
        castShadow={enableHeroShadow}
        color={palette.ivoryHex}
        intensity={1.15}
        position={[-6, 9.5, 7]}
        shadow-bias={-0.0008}
        shadow-camera-bottom={-5}
        shadow-camera-far={24}
        shadow-camera-left={-5}
        shadow-camera-near={1}
        shadow-camera-right={5}
        shadow-camera-top={5}
        shadow-mapSize={[512, 512]}
      />
      <pointLight
        color={palette.warmGlowHex}
        decay={2}
        distance={13}
        intensity={0.6 + lanternWarmthCount * 0.75}
        position={[0, 1.75, 2.25]}
        ref={warmLightRef}
      />

      {/* Moon disc + soft atmospheric halo */}
      <mesh position={[-7.2, 7.6, -16]}>
        <circleGeometry args={[1.1, 28]} />
        <meshBasicMaterial color={palette.ivoryHex} opacity={0.92} transparent />
      </mesh>
      <sprite position={[-7.2, 7.6, -16.3]} scale={[8.5, 8.5, 1]}>
        <spriteMaterial
          blending={THREE.AdditiveBlending}
          color={palette.mutedSageHex}
          depthWrite={false}
          map={glowMap}
          opacity={0.34}
          transparent
        />
      </sprite>
    </>
  );
}
