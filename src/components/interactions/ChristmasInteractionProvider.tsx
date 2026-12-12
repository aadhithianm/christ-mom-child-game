import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useReducedMotion } from '../world/capabilities';
import {
  ChristmasInteractionContext,
  type GroundPuffRequest,
  type PointerTarget,
  type ScrollChoreographyState,
  type SparkleBurstRequest,
} from './interactionContext';
import './interactions.css';

const MAX_ACTIVE_BURSTS = 5;
const BURST_LIFETIME_MS = 700;
const INTERACTION_COOLDOWN_MS = 900;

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

const LANTERN_MESSAGES: Record<string, string> = {
  west: 'West pathway lantern warmed — snow sparkles along cottage lane.',
  east: 'East pathway lantern lit — golden light guides the night sleigh.',
};

export interface ChristmasInteractionProviderProps {
  children: ReactNode;
}

export function ChristmasInteractionProvider({ children }: ChristmasInteractionProviderProps) {
  const reducedMotion = useReducedMotion();
  const [effectsEnabled, setEffectsEnabled] = useState(true);
  const [activeChapter, setActiveChapter] = useState<0 | 1 | 2 | 3>(0);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [bursts, setBursts] = useState<SparkleBurstRequest[]>([]);
  const [warmedLanterns, setWarmedLanterns] = useState<string[]>([]);
  const [heroWindowsLit, setHeroWindowsLit] = useState(false);
  const [chimneyPuffToken, setChimneyPuffToken] = useState(0);
  const [skyStarToken, setSkyStarToken] = useState(0);
  const [groundPuff, setGroundPuff] = useState<GroundPuffRequest>({ token: 0, x: 0, z: 2.2 });
  const [treeChimeCount, setTreeChimeCount] = useState(0);
  const [sleighWaveToken, setSleighWaveToken] = useState(0);
  const [playNote, setPlayNote] = useState<string | null>(null);
  const cooldownRef = useRef<Record<string, number>>({});

  const canTriggerCooldown = useCallback((key: string): boolean => {
    const now = performance.now();
    const last = cooldownRef.current[key] ?? -INTERACTION_COOLDOWN_MS;
    if (now - last < INTERACTION_COOLDOWN_MS) {
      return false;
    }
    cooldownRef.current[key] = now;
    return true;
  }, []);

  const pointerRef = useRef<PointerTarget>({
    x: 0,
    y: 0,
    active: false,
    lastActiveMs: 0,
  });

  const scrollRef = useRef<ScrollChoreographyState>({
    progress: 0,
    smoothedProgress: 0,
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

  const toggleLantern = useCallback((lanternId: string) => {
    setWarmedLanterns((prev) => {
      const exists = prev.includes(lanternId);
      const next = exists ? prev.filter((item) => item !== lanternId) : [...prev, lanternId];
      setPlayNote(
        exists
          ? 'Pathway lantern dimmed back to moonlit frost.'
          : (LANTERN_MESSAGES[lanternId] ?? 'Village lantern warmed with golden glow.'),
      );
      return next;
    });
  }, []);

  const triggerTreeChime = useCallback(() => {
    if (!canTriggerCooldown('tree')) {
      return;
    }
    setTreeChimeCount((prev) => prev + 1);
    setPlayNote('Evergreen boughs shook loose a soft flurry of snow.');
  }, [canTriggerCooldown]);

  const requestSleighWave = useCallback(() => {
    if (!canTriggerCooldown('sleigh')) {
      return;
    }
    setSleighWaveToken((prev) => prev + 1);
    setPlayNote('Santa waved back from the sleigh as the reindeer picked up pace.');
  }, [canTriggerCooldown]);

  const toggleHeroWindows = useCallback(() => {
    if (!canTriggerCooldown('windows')) {
      return;
    }
    setHeroWindowsLit((prev) => {
      const next = !prev;
      setPlayNote(
        next
          ? 'Cottage windows glowed warmly for the snowy street.'
          : 'Cottage windows dimmed back to quiet twilight.',
      );
      return next;
    });
  }, [canTriggerCooldown]);

  const triggerChimneyPuff = useCallback(() => {
    if (!canTriggerCooldown('chimney')) {
      return;
    }
    setChimneyPuffToken((prev) => prev + 1);
    setPlayNote('Warm chimney embers drifted up into the night air.');
  }, [canTriggerCooldown]);

  const triggerSkyStar = useCallback(() => {
    if (!canTriggerCooldown('sky')) {
      return;
    }
    setSkyStarToken((prev) => prev + 1);
    setPlayNote('A winter shooting star crossed above cottage valley.');
  }, [canTriggerCooldown]);

  const triggerGroundSnowPuff = useCallback(
    (x = 0, z = 2.2) => {
      if (!canTriggerCooldown('ground')) {
        return;
      }
      setGroundPuff((prev) => ({ token: prev.token + 1, x, z }));
      setPlayNote('Fresh powder puffed softly along the snowbank.');
    },
    [canTriggerCooldown],
  );

  // Viewport-normalized desktop mouse tracking across full-page scroll
  useEffect(() => {
    if (typeof window === 'undefined' || reducedMotion || !effectsEnabled) {
      return;
    }

    const handleWindowPointerMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') {
        return;
      }

      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      const normX = (event.clientX / vw) * 2 - 1;
      const normY = -((event.clientY / vh) * 2 - 1);

      pointerRef.current.x = Math.min(1, Math.max(-1, normX));
      pointerRef.current.y = Math.min(1, Math.max(-1, normY));
      pointerRef.current.active = true;
      pointerRef.current.lastActiveMs = performance.now();
    };

    const handleWindowPointerLeave = () => {
      pointerRef.current.active = false;
    };

    window.addEventListener('pointermove', handleWindowPointerMove, { passive: true });
    document.addEventListener('mouseleave', handleWindowPointerLeave);
    return () => {
      window.removeEventListener('pointermove', handleWindowPointerMove);
      document.removeEventListener('mouseleave', handleWindowPointerLeave);
    };
  }, [effectsEnabled, reducedMotion]);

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

    surface.addEventListener('click', handleBackgroundClick);
    return () => {
      surface.removeEventListener('click', handleBackgroundClick);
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
        warmedLanterns,
        toggleLantern,
        heroWindowsLit,
        toggleHeroWindows,
        chimneyPuffToken,
        triggerChimneyPuff,
        skyStarToken,
        triggerSkyStar,
        groundPuff,
        triggerGroundSnowPuff,
        treeChimeCount,
        triggerTreeChime,
        sleighWaveToken,
        requestSleighWave,
        playNote,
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
