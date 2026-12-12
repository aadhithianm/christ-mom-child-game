import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useReducedMotion } from '../world/capabilities';
import {
  ChristmasInteractionContext,
  type PointerTarget,
  type ScrollChoreographyState,
  type SparkleBurstRequest,
} from './interactionContext';
import './interactions.css';

const MAX_ACTIVE_BURSTS = 5;
const BURST_LIFETIME_MS = 700;

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) {
    return false;
  }

  return Boolean(
    target.closest(
      'a, button, input, select, textarea, label, [role="button"], [role="link"], nav, .cc-world-controls, .cc-mobile-nav, .preview-toolbar',
    ),
  );
}

export interface ChristmasInteractionProviderProps {
  children: ReactNode;
}

export function ChristmasInteractionProvider({ children }: ChristmasInteractionProviderProps) {
  const reducedMotion = useReducedMotion();
  const [effectsEnabled, setEffectsEnabled] = useState(true);
  const [activeChapter, setActiveChapter] = useState<0 | 1 | 2 | 3>(0);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [bursts, setBursts] = useState<SparkleBurstRequest[]>([]);

  const pointerRef = useRef<PointerTarget>({
    x: 0,
    y: 0,
    active: false,
    lastActiveMs: 0,
  });

  const scrollRef = useRef<ScrollChoreographyState>({
    progress: 0,
    activeChapter: 0,
    isScrolling: false,
    lastScrollMs: 0,
  });

  const burstIdRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const surfaceRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }

    const media = window.matchMedia('(pointer: coarse)');
    const sync = () => {
      setIsTouchDevice(media.matches);
    };
    sync();
    media.addEventListener('change', sync);
    return () => {
      media.removeEventListener('change', sync);
    };
  }, []);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timerId of timers) {
        window.clearTimeout(timerId);
      }
    };
  }, []);

  const pushBurst = useCallback(
    (clientX: number, clientY: number, bounds: DOMRect, kind: SparkleBurstRequest['kind']) => {
      if (reducedMotion || !effectsEnabled) {
        return;
      }

      const width = bounds.width > 0 ? bounds.width : 1024;
      const height = bounds.height > 0 ? bounds.height : 768;
      const xPercent = Math.min(96, Math.max(4, ((clientX - bounds.left) / width) * 100));
      const yPercent = Math.min(96, Math.max(4, ((clientY - bounds.top) / height) * 100));
      burstIdRef.current += 1;
      const nextId = burstIdRef.current;

      setBursts((prev) => [
        ...prev.slice(-(MAX_ACTIVE_BURSTS - 1)),
        { id: nextId, xPercent, yPercent, kind },
      ]);

      const timerId = window.setTimeout(() => {
        setBursts((prev) => prev.filter((item) => item.id !== nextId));
        timersRef.current = timersRef.current.filter((id) => id !== timerId);
      }, BURST_LIFETIME_MS);

      timersRef.current.push(timerId);
    },
    [reducedMotion, effectsEnabled],
  );

  const triggerBackgroundClick = useCallback(
    (clientX: number, clientY: number, bounds: DOMRect) => {
      pushBurst(clientX, clientY, bounds, 'snowflake');
    },
    [pushBurst],
  );

  const triggerCtaPulse = useCallback(
    (clientX: number, clientY: number, bounds: DOMRect) => {
      pushBurst(clientX, clientY, bounds, 'cta');
    },
    [pushBurst],
  );

  useEffect(() => {
    const surface = surfaceRef.current;
    if (!surface) {
      return;
    }

    const handleBackgroundClick = (event: MouseEvent) => {
      if (reducedMotion || !effectsEnabled) {
        return;
      }
      if (window.getSelection()?.toString().trim()) {
        return;
      }
      if (isInteractiveTarget(event.target)) {
        return;
      }
      const rect = surface.getBoundingClientRect();
      triggerBackgroundClick(event.clientX, event.clientY, rect);
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (reducedMotion || !effectsEnabled || event.pointerType !== 'mouse') {
        return;
      }
      const rect = surface.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        return;
      }
      const normX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      const normY = -(((event.clientY - rect.top) / rect.height) * 2 - 1);

      pointerRef.current.x = Math.min(1, Math.max(-1, normX));
      pointerRef.current.y = Math.min(1, Math.max(-1, normY));
      pointerRef.current.active = true;
      pointerRef.current.lastActiveMs = performance.now();
    };

    const handlePointerLeave = () => {
      pointerRef.current.active = false;
    };

    surface.addEventListener('click', handleBackgroundClick);
    surface.addEventListener('pointermove', handlePointerMove, { passive: true });
    surface.addEventListener('pointerleave', handlePointerLeave);
    return () => {
      surface.removeEventListener('click', handleBackgroundClick);
      surface.removeEventListener('pointermove', handlePointerMove);
      surface.removeEventListener('pointerleave', handlePointerLeave);
    };
  }, [effectsEnabled, reducedMotion, triggerBackgroundClick]);

  return (
    <ChristmasInteractionContext.Provider
      value={{
        pointerRef,
        scrollRef,
        activeChapter,
        setActiveChapter,
        reducedMotion,
        isTouchDevice,
        effectsEnabled,
        setEffectsEnabled,
        triggerBackgroundClick,
        triggerCtaPulse,
        bursts,
      }}
    >
      <div className="cc-interaction-surface" ref={surfaceRef}>
        {children}

        {bursts.length > 0 && !reducedMotion && effectsEnabled ? (
          <div aria-hidden="true" className="cc-effects-layer">
            {bursts.map((burst) => (
              <span
                className={`cc-spark-burst cc-spark-burst--${burst.kind}`}
                key={burst.id}
                style={{ left: `${String(burst.xPercent)}%`, top: `${String(burst.yPercent)}%` }}
              />
            ))}
          </div>
        ) : null}
      </div>
    </ChristmasInteractionContext.Provider>
  );
}
