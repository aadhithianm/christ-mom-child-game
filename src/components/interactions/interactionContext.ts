import { createContext, useContext, type RefObject } from 'react';

export interface PointerTarget {
  x: number;
  y: number;
  active: boolean;
  lastActiveMs: number;
}

export interface ScrollChoreographyState {
  progress: number;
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

export interface ChristmasInteractionContextValue {
  pointerRef: RefObject<PointerTarget>;
  scrollRef: RefObject<ScrollChoreographyState>;
  activeChapter: 0 | 1 | 2 | 3;
  setActiveChapter: (chapter: 0 | 1 | 2 | 3) => void;
  reducedMotion: boolean;
  isTouchDevice: boolean;
  effectsEnabled: boolean;
  setEffectsEnabled: (enabled: boolean) => void;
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
