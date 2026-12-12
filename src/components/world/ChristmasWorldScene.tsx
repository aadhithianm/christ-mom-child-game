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
import { VillageStaticFallback, type WorldSceneMode } from './VillageStaticFallback';
import './world.css';

const LazyVillageCanvas = lazy(() => import('./VillageCanvas'));

export interface ChristmasWorldSceneProps {
  mode: WorldSceneMode;
  variant?: 'compact' | 'immersive';
  message: string;
  eyebrow?: string;
  className?: string;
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
}: ChristmasWorldSceneProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const interaction = useChristmasInteraction();
  const reducedMotion = useReducedMotion();
  const isMobile = useIsMobileViewport(768);
  const isTabVisible = useDocumentVisibility();
  const isInView = useElementInView(stageRef);

  const webglSupported = useMemo(() => isWebGLAvailable(), []);
  const [preferStatic, setPreferStatic] = useState(false);
  const [replayKey, setReplayKey] = useState(0);
  const [delivered, setDelivered] = useState(false);
  const [dismissedMessage, setDismissedMessage] = useState(false);

  const isStaticMode = reducedMotion || !webglSupported || preferStatic;
  const isPaused = isStaticMode || !isTabVisible || (variant === 'compact' && !isInView);
  const effectsEnabled = interaction ? interaction.effectsEnabled : true;

  useEffect(() => {
    setDismissedMessage(false);
    setDelivered(isStaticMode);
  }, [message, isStaticMode]);

  const handleEnvelopeDelivered = useCallback(() => {
    setDelivered(true);
  }, []);

  const handleReplay = () => {
    setPreferStatic(false);
    setDismissedMessage(false);
    setDelivered(false);
    setReplayKey((prev) => prev + 1);
  };

  const handleSkipToStatic = () => {
    setPreferStatic(true);
    setDelivered(true);
  };

  const staticFallback = <VillageStaticFallback mode={mode} />;
  const stageClasses = [
    variant === 'immersive' ? 'cc-world-immersive-stage' : 'cc-world-stage',
    mode === 'waiting' && variant === 'compact' ? 'cc-world-stage--waiting' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const statusText = !webglSupported
    ? 'Static village illustration (WebGL unavailable).'
    : reducedMotion
      ? 'Static village illustration (reduced motion active).'
      : preferStatic
        ? 'Static village view.'
        : mode === 'waiting'
          ? 'Winter village square with distant sleigh pass.'
          : delivered
            ? 'Santa’s sleigh delivered your holiday note.'
            : 'Santa’s sleigh is crossing the snowy village.';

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
      {isStaticMode ? (
        staticFallback
      ) : (
        <Suspense
          fallback={
            <>
              {staticFallback}
              <div aria-live="polite" className="cc-world-loading-pill">
                <span aria-hidden="true" className="cc-world-loading-dot" />
                <span>Preparing winter village…</span>
              </div>
            </>
          }
        >
          <LazyVillageCanvas
            effectsEnabled={effectsEnabled}
            fallback={staticFallback}
            isMobile={isMobile}
            isPaused={isPaused}
            mode={mode}
            onEnvelopeDelivered={handleEnvelopeDelivered}
            onToggleLantern={interaction?.toggleLantern}
            onTreeChime={interaction?.triggerTreeChime}
            onWaveTriggered={interaction?.requestSleighWave}
            pointerRef={interaction?.pointerRef}
            replayKey={replayKey}
            scrollRef={interaction?.scrollRef}
            treeChimeCount={interaction?.treeChimeCount}
            variant={variant}
            warmedLanterns={interaction?.warmedLanterns}
            waveTriggerToken={interaction?.sleighWaveToken}
          />
        </Suspense>
      )}
      {variant === 'immersive' ? <div aria-hidden="true" className="cc-world-scrim" /> : null}
    </div>
  );

  const controlsAndDispatch = (
    <>
      <div className="cc-world-controls">
        <p className="cc-world-caption">{statusText}</p>
        <div className="cc-world-actions">
          <InteractionPreferences />
          {webglSupported && !reducedMotion && !isStaticMode ? (
            <>
              <Button onClick={handleSkipToStatic} size="sm" type="button" variant="ghost">
                Static view
              </Button>
              <Button onClick={handleReplay} size="sm" type="button" variant="secondary">
                Replay sleigh
              </Button>
            </>
          ) : null}

          {webglSupported && !reducedMotion && preferStatic ? (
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
              <span aria-hidden="true" className="cc-world-dispatch-icon">
                <EnvelopeSealIcon />
              </span>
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
