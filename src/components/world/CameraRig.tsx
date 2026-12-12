import { useFrame, useThree } from '@react-three/fiber';
import { type RefObject, useMemo } from 'react';
import * as THREE from 'three';
import type { ScrollChoreographyState } from '../interactions';
import type { WorldSceneMode } from './VillageStaticFallback';

export interface CameraRigProps {
  mode: WorldSceneMode;
  isMobile: boolean;
  isPaused: boolean;
  scrollRef?: RefObject<ScrollChoreographyState>;
}

interface ChapterCameraKeyframe {
  position: [number, number, number];
  lookAt: [number, number, number];
}

const CHAPTER_KEYFRAMES: readonly ChapterCameraKeyframe[] = [
  { position: [0, 2.85, 10.4], lookAt: [0, 1.05, -0.5] },
  { position: [-0.85, 2.35, 8.7], lookAt: [-0.75, 0.95, -1.25] },
  { position: [0.85, 2.55, 8.3], lookAt: [0.55, 1.35, -1.4] },
  { position: [0, 2.15, 7.6], lookAt: [0, 1.3, -1.4] },
];

/**
 * Sole owner of scene camera position and look-at transforms on / and /dashboard.
 */
export function CameraRig({ mode, isMobile, isPaused, scrollRef }: CameraRigProps) {
  const { camera } = useThree();
  const targetPos = useMemo(() => new THREE.Vector3(0, 2.85, 10.4), []);
  const targetLook = useMemo(() => new THREE.Vector3(0, 1.05, -0.5), []);
  const currentLook = useMemo(() => new THREE.Vector3(0, 1.05, -0.5), []);

  useFrame((_state, delta) => {
    if (isPaused) {
      return;
    }

    const zOffset = isMobile ? 1.15 : 0;

    if (mode === 'waiting' || !scrollRef) {
      targetPos.set(0, 2.85, 10.4 + zOffset);
      targetLook.set(0, 1.05, -0.5);
    } else {
      const p = THREE.MathUtils.clamp(scrollRef.current.progress, 0, 1);
      const scaled = p * (CHAPTER_KEYFRAMES.length - 1);
      const lowerIdx = Math.min(CHAPTER_KEYFRAMES.length - 2, Math.floor(scaled));
      const upperIdx = lowerIdx + 1;
      const frac = scaled - lowerIdx;

      const a = CHAPTER_KEYFRAMES[lowerIdx];
      const b = CHAPTER_KEYFRAMES[upperIdx];

      targetPos.set(
        THREE.MathUtils.lerp(a.position[0], b.position[0], frac),
        THREE.MathUtils.lerp(a.position[1], b.position[1], frac),
        THREE.MathUtils.lerp(a.position[2], b.position[2], frac) + zOffset,
      );
      targetLook.set(
        THREE.MathUtils.lerp(a.lookAt[0], b.lookAt[0], frac),
        THREE.MathUtils.lerp(a.lookAt[1], b.lookAt[1], frac),
        THREE.MathUtils.lerp(a.lookAt[2], b.lookAt[2], frac),
      );
    }

    const damp = 1 - Math.exp(-Math.min(delta, 0.05) * 4.2);
    camera.position.lerp(targetPos, damp);
    currentLook.lerp(targetLook, damp);
    camera.lookAt(currentLook);
  });

  return null;
}
