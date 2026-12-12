import { createContext, useContext, type RefObject } from 'react';

export interface PointerTarget {
  x: number;
  y: number;
  active: boolean;
  lastActiveMs: number;
}

export interface ScrollChoreographyState {
  /** Raw scroll progress [0..1] written exclusively by ScrollChapterObserver */
  progress: number;
  /** Frame-damped scroll progress [0..1] updated inside the world frame loop */
  smoothedProgress: number;
  activeChapter: 0 | 1 | 2 | 3;
  isScrolling: boolean;
  lastScrollMs: number;
}

export interface SparkleBurstRequest {
  id: number;
  xPercent: number;
  yPercent: number;
  kind: 'snowflake' | 'cta';
}

export interface GroundPuffRequest {
  token: number;
  x: number;
  z: number;
}

export interface ChristmasInteractionContextValue {
  pointerRef: RefObject<PointerTarget>;
  scrollRef: RefObject<ScrollChoreographyState>;
  activeChapter: 0 | 1 | 2 | 3;
  setActiveChapter: (chapter: 0 | 1 | 2 | 3) => void;
  reducedMotion: boolean;
  isTouchDevice: boolean;
  effectsEnabled: boolean;
  setEffectsEnabled: (enabled: boolean) => void;
  warmedLanterns: readonly string[];
  toggleLantern: (lanternId: string) => void;
  heroWindowsLit: boolean;
  toggleHeroWindows: () => void;
  chimneyPuffToken: number;
  triggerChimneyPuff: () => void;
  skyStarToken: number;
  triggerSkyStar: () => void;
  groundPuff: GroundPuffRequest;
  triggerGroundSnowPuff: (x?: number, z?: number) => void;
  treeChimeCount: number;
  triggerTreeChime: () => void;
  sleighWaveToken: number;
  requestSleighWave: () => void;
  playNote: string | null;
  triggerBackgroundClick: (clientX: number, clientY: number, bounds: DOMRect) => void;
  triggerCtaPulse: (clientX: number, clientY: number, bounds: DOMRect) => void;
  bursts: readonly SparkleBurstRequest[];
}

export const ChristmasInteractionContext = createContext<ChristmasInteractionContextValue | null>(
  null,
);

export function useChristmasInteraction(): ChristmasInteractionContextValue | null {
  return useContext(ChristmasInteractionContext);
}
