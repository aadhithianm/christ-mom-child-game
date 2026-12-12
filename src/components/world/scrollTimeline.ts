import * as THREE from 'three';

export const SCROLL_CHAPTER_THRESHOLDS = {
  invitationEnd: 0.25,
  joinMagicEnd: 0.55,
  waitingEnd: 0.8,
} as const;

/** Timeline windows approved for the 4-chapter scroll story */
export const STORY_TIMELINE = {
  sleighArriveStart: 0.25,
  sleighArriveEnd: 0.5,
  giftDropStart: 0.55,
  giftDropEnd: 0.66,
  windowWarmStart: 0.68,
  windowWarmEnd: 0.8,
  sleighDepartStart: 0.78,
  sleighDepartEnd: 1.0,
  replayDropProgress: 0.62,
} as const;

export const HERO_DOORSTEP_POS = new THREE.Vector3(0, 0.22, 1.38);

export function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export function rangeProgress(p: number, start: number, length: number): number {
  if (length <= 0) {
    return p >= start ? 1 : 0;
  }
  return clamp01((p - start) / length);
}

export function smoothstep01(x: number): number {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
}

export function easeInOutCosine(x: number): number {
  return 0.5 - Math.cos(Math.PI * clamp01(x)) * 0.5;
}

/**
 * Shared sleigh spline across the night village:
 * - u = 0..0.14: high distant sky entry past the moon
 * - u = 0.50: poise hover directly above the hero house doorstep
 * - u = 1.00: ascending exit toward the eastern horizon
 */
export function createStorySleighCurve(): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3([
    new THREE.Vector3(-18, 9.2, -13),
    new THREE.Vector3(-9.5, 6.8, -8.2),
    new THREE.Vector3(-4.2, 4.3, -2.2),
    new THREE.Vector3(0, 3.05, 1.15),
    new THREE.Vector3(4.6, 4.5, -0.5),
    new THREE.Vector3(11.5, 7.2, -6.5),
    new THREE.Vector3(21, 10.6, -13.5),
  ]);
}

export function createCameraPositionCurve(): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.6, 2.55, 11.4),
    new THREE.Vector3(-4.1, 3.25, 9.8),
    new THREE.Vector3(-2.6, 3.05, 7.6),
    new THREE.Vector3(2.4, 2.15, 6.2),
    new THREE.Vector3(0.85, 1.48, 5.1),
    new THREE.Vector3(2.9, 3.6, 8.9),
    new THREE.Vector3(0, 2.75, 11.2),
  ]);
}

export function createCameraLookCurve(): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.15, 0),
    new THREE.Vector3(-1.4, 2.35, -0.8),
    new THREE.Vector3(-0.65, 2.55, 0),
    new THREE.Vector3(0, 0.9, 1.15),
    new THREE.Vector3(0, 0.52, 1.38),
    new THREE.Vector3(0, 1.25, 0),
    new THREE.Vector3(0, 1.2, 0),
  ]);
}

/**
 * Pure mapping of scroll progress [0..1] to sleigh spline parameter u [0..1].
 * - 0.00–0.25: subtle silhouette entry near u = 0.06..0.14
 * - 0.25–0.50: approach sweeping cleanly down to u = 0.50 over the hero house
 * - 0.50–0.78: poised hover near drop point u = 0.50 while gift lands and windows warm
 * - 0.78–1.00: departing skyward to u = 1.00
 */
export function computeSleighProgressU(p: number): { u: number; visible: boolean } {
  const clamped = clamp01(p);
  if (clamped < STORY_TIMELINE.sleighArriveStart) {
    const intro = easeInOutCosine(rangeProgress(clamped, 0, STORY_TIMELINE.sleighArriveStart));
    return {
      u: 0.04 + intro * 0.1,
      visible: true,
    };
  }

  if (clamped < STORY_TIMELINE.sleighArriveEnd) {
    const t = easeInOutCosine(
      rangeProgress(
        clamped,
        STORY_TIMELINE.sleighArriveStart,
        STORY_TIMELINE.sleighArriveEnd - STORY_TIMELINE.sleighArriveStart,
      ),
    );
    return {
      u: 0.14 + t * 0.36,
      visible: true,
    };
  }

  if (clamped < STORY_TIMELINE.sleighDepartStart) {
    return {
      u: 0.5,
      visible: true,
    };
  }

  const depart = rangeProgress(
    clamped,
    STORY_TIMELINE.sleighDepartStart,
    STORY_TIMELINE.sleighDepartEnd - STORY_TIMELINE.sleighDepartStart,
  );
  const easedDepart = depart * depart;
  const u = 0.5 + easedDepart * 0.5;
  return {
    u,
    visible: u < 0.995,
  };
}

export interface GiftTimelineState {
  visible: boolean;
  dropProgress: number;
  landed: boolean;
  sparkleIntensity: number;
  position: [number, number, number];
}

const SL_RELEASE_ANCHOR = new THREE.Vector3(0, 2.7, 1.15);

/**
 * Pure computation of the doorstep gift position and sparkle halo from progress.
 * Gift releases smoothly at p = 0.55 and lands solidly on the hero doorstep at p = 0.66.
 */
export function computeGiftTimelineState(p: number): GiftTimelineState {
  const clamped = clamp01(p);
  if (clamped < STORY_TIMELINE.giftDropStart) {
    return {
      visible: false,
      dropProgress: 0,
      landed: false,
      sparkleIntensity: 0,
      position: [SL_RELEASE_ANCHOR.x, SL_RELEASE_ANCHOR.y, SL_RELEASE_ANCHOR.z],
    };
  }

  const gp = rangeProgress(
    clamped,
    STORY_TIMELINE.giftDropStart,
    STORY_TIMELINE.giftDropEnd - STORY_TIMELINE.giftDropStart,
  );
  const x = THREE.MathUtils.lerp(SL_RELEASE_ANCHOR.x, HERO_DOORSTEP_POS.x, gp);
  const yBase = THREE.MathUtils.lerp(SL_RELEASE_ANCHOR.y, HERO_DOORSTEP_POS.y, gp * gp);
  const settleBounce = Math.sin(rangeProgress(clamped, 0.64, 0.05) * Math.PI) * 0.06;
  const z = THREE.MathUtils.lerp(SL_RELEASE_ANCHOR.z, HERO_DOORSTEP_POS.z, gp);
  const landed = clamped >= STORY_TIMELINE.giftDropEnd - 0.01;
  const sparkleBurst = rangeProgress(clamped, 0.65, 0.16);
  const glowRest = landed ? 0.35 : 0.15;

  return {
    visible: true,
    dropProgress: gp,
    landed,
    sparkleIntensity:
      glowRest + (sparkleBurst > 0 && sparkleBurst < 1 ? (1 - sparkleBurst) * 0.75 : 0),
    position: [x, yBase + settleBounce, z],
  };
}

/**
 * Warmth factor [0..1] for the hero cottage windows and doorstep lantern (0.68 -> 0.80).
 */
export function computeWindowWarmth(p: number): number {
  return smoothstep01(
    rangeProgress(
      p,
      STORY_TIMELINE.windowWarmStart,
      STORY_TIMELINE.windowWarmEnd - STORY_TIMELINE.windowWarmStart,
    ),
  );
}
