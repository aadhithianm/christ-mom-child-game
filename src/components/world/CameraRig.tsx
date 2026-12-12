import { useFrame, useThree } from '@react-three/fiber';
import { type RefObject, useMemo } from 'react';
import * as THREE from 'three';
import type { PointerTarget, ScrollChoreographyState } from '../interactions';
import {
  HERO_DOORSTEP_POS,
  computeGiftTimelineState,
  computeSleighProgressU,
  createCameraLookCurve,
  createCameraPositionCurve,
  createStorySleighCurve,
  rangeProgress,
  smoothstep01,
} from './scrollTimeline';
import type { WorldSceneMode } from './VillageStaticFallback';

export interface CameraRigProps {
  mode: WorldSceneMode;
  variant?: 'compact' | 'immersive';
  isMobile: boolean;
  isPaused: boolean;
  reducedMotion?: boolean;
  pointerRef?: RefObject<PointerTarget>;
  scrollRef?: RefObject<ScrollChoreographyState>;
}

/**
 * Sole owner of scene camera position, look-at, and portrait FOV adaptation.
 * In landing mode, camera position and target follow scrollRef.smoothedProgress
 * with blended focus onto the arriving sleigh and doorstep gift drop.
 */
export function CameraRig({
  mode,
  variant = 'compact',
  isMobile,
  isPaused,
  reducedMotion = false,
  pointerRef,
  scrollRef,
}: CameraRigProps) {
  const { camera, size } = useThree();
  const posCurve = useMemo(() => createCameraPositionCurve(), []);
  const lookCurve = useMemo(() => createCameraLookCurve(), []);
  const sleighCurve = useMemo(() => createStorySleighCurve(), []);

  const targetPos = useMemo(() => new THREE.Vector3(1.6, 2.55, 11.4), []);
  const targetLook = useMemo(() => new THREE.Vector3(0, 1.15, 0), []);
  const currentLook = useMemo(() => new THREE.Vector3(0, 1.15, 0), []);
  const sleighTarget = useMemo(() => new THREE.Vector3(), []);
  const giftTarget = useMemo(() => new THREE.Vector3(), []);

  useFrame((_state, delta) => {
    if (isPaused && !reducedMotion) {
      return;
    }

    const aspect = size.height > 0 ? size.width / size.height : 1.6;
    const portraitBoost = THREE.MathUtils.clamp(1 - aspect, 0, 0.65);

    if (camera instanceof THREE.PerspectiveCamera) {
      const targetFov = (isMobile ? 42 : 38) + portraitBoost * 24;
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = targetFov;
        camera.updateProjectionMatrix();
      }
    }

    const distanceMultiplier = 1 + portraitBoost * 0.45;

    if (mode === 'waiting' || !scrollRef) {
      targetPos.set(0, 2.85, 10.4 + (isMobile ? 1.25 : 0));
      targetLook.set(0, 1.05, -0.5);
    } else {
      const p = scrollRef.current.smoothedProgress;
      posCurve.getPoint(p, targetPos);
      lookCurve.getPoint(p, targetLook);

      // Blend camera gaze briefly toward the arriving sleigh, then the dropping gift
      const sleighState = computeSleighProgressU(p);
      const followSleighWeight =
        smoothstep01(rangeProgress(p, 0.24, 0.14)) *
        (1 - smoothstep01(rangeProgress(p, 0.48, 0.1)));
      if (sleighState.visible && followSleighWeight > 0.001) {
        sleighCurve.getPoint(sleighState.u, sleighTarget);
        targetLook.lerp(sleighTarget, followSleighWeight * 0.68);
      }

      const giftState = computeGiftTimelineState(p);
      const followGiftWeight =
        smoothstep01(rangeProgress(p, 0.54, 0.08)) *
        (1 - smoothstep01(rangeProgress(p, 0.72, 0.14)));
      if (giftState.visible && followGiftWeight > 0.001) {
        giftTarget.set(giftState.position[0], giftState.position[1], giftState.position[2]);
        targetLook.lerp(giftTarget, followGiftWeight * 0.85);
      } else if (p >= 0.72) {
        targetLook.lerp(HERO_DOORSTEP_POS, 0.28);
      }

      targetPos.multiplyScalar(distanceMultiplier);

      const pointer = pointerRef?.current;
      const parallaxActive =
        variant === 'immersive' && !isMobile && !reducedMotion && Boolean(pointer?.active);
      if (parallaxActive && pointer) {
        const scrollWeight = scrollRef.current.isScrolling ? 0.35 : 1;
        targetPos.x += pointer.x * 0.55 * scrollWeight;
        targetPos.y -= pointer.y * 0.28 * scrollWeight;
      }
    }

    if (reducedMotion) {
      camera.position.copy(targetPos);
      currentLook.copy(targetLook);
    } else {
      const damp = 1 - Math.exp(-Math.min(delta, 0.05) * 5.2);
      camera.position.lerp(targetPos, damp);
      currentLook.lerp(targetLook, damp);
    }
    camera.lookAt(currentLook);
  });

  return null;
}
