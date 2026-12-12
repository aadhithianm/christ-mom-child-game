import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { InteractionPreferences, useChristmasInteraction } from '../interactions';
import { Button } from '../ui';
import {
  isWebGLAvailable,
  useDocumentVisibility,
  useElementInView,
  useIsMobileViewport,
  useReducedMotion,
} from './capabilities';
import { STORY_TIMELINE } from './scrollTimeline';
import { VillageStaticFallback, type WorldSceneMode } from './VillageStaticFallback';
import './world.css';

const LazyVillageCanvas = lazy(() => import('./VillageCanvas'));

export interface ChristmasWorldSceneProps {
  mode: WorldSceneMode;
  variant?: 'compact' | 'immersive';
  message: string;
  eyebrow?: string;
  className?: string;
  onGiftActivate?: () => void;
  onSantaEasterEgg?: () => void;
}

function EnvelopeSealIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      focusable="false"
      height="16"
      viewBox="0 0 18 18"
      width="16"
    >
      <rect height="11" rx="1.5" stroke="currentColor" strokeWidth="1.3" width="14" x="2" y="3.5" />
      <path
        d="M2.5 4.5L9 9.5L15.5 4.5"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.3"
      />
    </svg>
  );
}

export function ChristmasWorldScene({
  mode,
  variant = 'compact',
  message,
  eyebrow = 'Santa’s Sleigh Dispatch',
  className,
  onGiftActivate,
  onSantaEasterEgg,
}: ChristmasWorldSceneProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const santaTapTimesRef = useRef<number[]>([]);
  const interaction = useChristmasInteraction();
  const reducedMotion = useReducedMotion();
  const isMobile = useIsMobileViewport(768);
  const isTabVisible = useDocumentVisibility();
  const isInView = useElementInView(stageRef);

  const webglSupported = useMemo(() => isWebGLAvailable(), []);
  const [preferStatic, setPreferStatic] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [replayKey, setReplayKey] = useState(0);
  const [delivered, setDelivered] = useState(false);
  const [canvasReady, setCanvasReady] = useState(false);
  const [dismissedMessage, setDismissedMessage] = useState(false);

  // Under reduced motion, compact scenes render static artwork cleanly; landing story keeps scrubbed demand WebGL
  const isStaticMode =
    !webglSupported || contextLost || preferStatic || (variant === 'compact' && reducedMotion);
  const isPaused = isStaticMode || !isTabVisible || (variant === 'compact' && !isInView);
  const effectsEnabled = interaction ? interaction.effectsEnabled : true;

  useEffect(() => {
    setDismissedMessage(false);
    setDelivered(isStaticMode);
  }, [message, isStaticMode]);

  useEffect(() => {
    if (isStaticMode) {
      setCanvasReady(false);
    }
  }, [isStaticMode]);

  const handleEnvelopeDelivered = useCallback(() => {
    setDelivered(true);
  }, []);

  const handleSantaTap = useCallback(() => {
    interaction?.requestSleighWave();
    if (!onSantaEasterEgg) {
      return;
    }
    const now = performance.now();
    const recent = santaTapTimesRef.current.filter((t) => now - t <= 2500);
    recent.push(now);
    if (recent.length >= 3) {
      santaTapTimesRef.current = [];
      onSantaEasterEgg();
    } else {
      santaTapTimesRef.current = recent;
    }
  }, [interaction, onSantaEasterEgg]);

  const handleReplay = () => {
    setPreferStatic(false);
    setDismissedMessage(false);

    if (variant === 'immersive' && typeof window !== 'undefined') {
      const storyEl = document.querySelector<HTMLElement>('.cc-landing-story');
      if (storyEl) {
        const storyTop = storyEl.getBoundingClientRect().top + window.scrollY;
        const scrollable = Math.max(1, storyEl.offsetHeight - window.innerHeight * 0.85);
        const targetScrollY = storyTop + scrollable * STORY_TIMELINE.replayDropProgress;
        window.scrollTo({
          top: Math.max(0, targetScrollY),
          behavior: reducedMotion ? 'auto' : 'smooth',
        });
        return;
      }
    }

    setDelivered(false);
    setReplayKey((prev) => prev + 1);
  };

  const handleSkipToStatic = () => {
    setPreferStatic(true);
    setDelivered(true);
  };

  const staticFallback = <VillageStaticFallback mode={mode} onSantaTap={handleSantaTap} />;
  const stageClasses = [
    variant === 'immersive' ? 'cc-world-immersive-stage' : 'cc-world-stage',
    mode === 'waiting' && variant === 'compact' ? 'cc-world-stage--waiting' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const statusText = !webglSupported
    ? 'Static village illustration (WebGL unavailable).'
    : reducedMotion
      ? variant === 'immersive'
        ? 'Scroll story (reduced motion active — continuous effects paused).'
        : 'Static village illustration (reduced motion active).'
      : preferStatic
        ? 'Static village view.'
        : mode === 'waiting'
          ? 'Winter village square with distant sleigh pass.'
          : delivered
            ? 'Santa’s sleigh delivered your doorstep gift.'
            : 'Scroll through the village as Santa brings the gift.';

  const stageElement = (
    <div
      aria-label={
        mode === 'waiting'
          ? 'Christmas village square and distant sleigh scene'
          : 'Snowy Christmas village and Santa sleigh arrival'
      }
      className={stageClasses}
      ref={stageRef}
      role="region"
    >
      {/* Static village poster renders immediately underneath until the WebGL canvas fades in */}
      <div
        className={[
          'cc-world-poster-layer',
          !isStaticMode && canvasReady ? 'cc-world-poster-layer--hidden' : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {staticFallback}
      </div>

      {!isStaticMode ? (
        <div
          className={['cc-world-canvas-stage', canvasReady ? 'cc-world-canvas-stage--ready' : '']
            .filter(Boolean)
            .join(' ')}
        >
          <Suspense
            fallback={
              <div aria-live="polite" className="cc-world-loading-pill">
                <span aria-hidden="true" className="cc-world-loading-dot" />
                <span>Preparing winter village…</span>
              </div>
            }
          >
            <LazyVillageCanvas
              chimneyPuffToken={interaction?.chimneyPuffToken}
              effectsEnabled={effectsEnabled}
              fallback={staticFallback}
              groundPuff={interaction?.groundPuff}
              heroWindowsLit={interaction?.heroWindowsLit}
              isMobile={isMobile}
              isPaused={isPaused}
              mode={mode}
              onCanvasReady={() => {
                setCanvasReady(true);
              }}
              onChimneyPuff={interaction?.triggerChimneyPuff}
              onContextLost={() => {
                setContextLost(true);
              }}
              onEnvelopeDelivered={handleEnvelopeDelivered}
              onGiftActivate={onGiftActivate}
              onGroundSnowPuff={interaction?.triggerGroundSnowPuff}
              onSkyStar={interaction?.triggerSkyStar}
              onToggleLantern={interaction?.toggleLantern}
              onToggleWindows={interaction?.toggleHeroWindows}
              onTreeChime={interaction?.triggerTreeChime}
              onWaveTriggered={handleSantaTap}
              pointerRef={interaction?.pointerRef}
              reducedMotion={reducedMotion}
              replayKey={replayKey}
              scrollRef={interaction?.scrollRef}
              skyStarToken={interaction?.skyStarToken}
              treeChimeCount={interaction?.treeChimeCount}
              variant={variant}
              warmedLanterns={interaction?.warmedLanterns}
              waveTriggerToken={interaction?.sleighWaveToken}
            />
          </Suspense>
        </div>
      ) : null}
      {variant === 'immersive' ? <div aria-hidden="true" className="cc-world-scrim" /> : null}
    </div>
  );

  const controlsAndDispatch = (
    <>
      <div className="cc-world-controls">
        <p className="cc-world-caption">{statusText}</p>
        <div className="cc-world-actions">
          <InteractionPreferences />
          {webglSupported && !isStaticMode ? (
            <>
              <Button onClick={handleSkipToStatic} size="sm" type="button" variant="ghost">
                Static view
              </Button>
              <Button onClick={handleReplay} size="sm" type="button" variant="secondary">
                Replay sleigh
              </Button>
            </>
          ) : null}

          {webglSupported && preferStatic ? (
            <Button onClick={handleReplay} size="sm" type="button" variant="secondary">
              Play 3D scene
            </Button>
          ) : null}
        </div>
      </div>

      {!dismissedMessage ? (
        <aside
          aria-live="polite"
          className={[
            'cc-world-dispatch',
            delivered || isStaticMode ? 'cc-world-dispatch--delivered' : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <div className="cc-world-dispatch-row">
            <div className="cc-world-dispatch-body">
              <button
                aria-label="Santa’s Sleigh Dispatch emblem"
                className="cc-world-dispatch-icon"
                onClick={handleSantaTap}
                type="button"
              >
                <EnvelopeSealIcon />
              </button>
              <div>
                <p className="cc-world-dispatch-eyebrow">{eyebrow}</p>
                <p className="cc-world-dispatch-text">{message}</p>
              </div>
            </div>
            <Button
              aria-label="Dismiss sleigh dispatch"
              onClick={() => {
                setDismissedMessage(true);
              }}
              size="sm"
              type="button"
              variant="ghost"
            >
              Dismiss
            </Button>
          </div>
        </aside>
      ) : null}
    </>
  );

  if (variant === 'immersive') {
    return (
      <>
        <div className={['cc-world-immersive-backdrop', className].filter(Boolean).join(' ')}>
          {stageElement}
        </div>
        <div className="cc-world-shell cc-world-shell--hud">{controlsAndDispatch}</div>
      </>
    );
  }

  return (
    <div className={['cc-world-shell', className].filter(Boolean).join(' ')}>
      {stageElement}
      {controlsAndDispatch}
    </div>
  );
}
