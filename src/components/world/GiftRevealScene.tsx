import { Suspense, lazy, useCallback, useMemo, useRef, useState } from 'react';
import { Button, StatusBadge } from '../ui';
import {
  isWebGLAvailable,
  useDocumentVisibility,
  useElementInView,
  useIsMobileViewport,
  useReducedMotion,
} from './capabilities';
import { GiftRevealStaticFallback } from './GiftRevealStaticFallback';
import './world.css';

const LazyGiftRevealCanvas = lazy(() => import('./GiftRevealCanvas'));

export interface GiftRevealSceneProps {
  childName: string;
  childRegNo: string;
  exchangeNote?: string;
}

export function GiftRevealScene({ childName, childRegNo, exchangeNote }: GiftRevealSceneProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();
  const isMobile = useIsMobileViewport(768);
  const isTabVisible = useDocumentVisibility();
  const isInView = useElementInView(stageRef);

  const webglSupported = useMemo(() => isWebGLAvailable(), []);
  const [preferStatic, setPreferStatic] = useState(false);
  const [replayKey, setReplayKey] = useState(0);
  const [opened, setOpened] = useState(() => reducedMotion || !webglSupported);

  const isStaticMode = reducedMotion || !webglSupported || preferStatic;
  const isPaused = isStaticMode || !isTabVisible || !isInView;

  const handleRevealComplete = useCallback(() => {
    setOpened(true);
  }, []);

  const handleReplay = () => {
    setPreferStatic(false);
    setOpened(false);
    setReplayKey((prev) => prev + 1);
  };

  const handleSkipAnimation = () => {
    setPreferStatic(true);
    setOpened(true);
  };

  const staticFallback = <GiftRevealStaticFallback opened={opened || isStaticMode} />;

  return (
    <div className="cc-world-shell">
      <div
        aria-label="Christmas gift reveal animation"
        className="cc-world-stage cc-world-stage--reveal"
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
                  <span>Preparing your gift…</span>
                </div>
              </>
            }
          >
            <LazyGiftRevealCanvas
              fallback={staticFallback}
              isMobile={isMobile}
              isPaused={isPaused}
              onRevealComplete={handleRevealComplete}
              replayKey={replayKey}
            />
          </Suspense>
        )}
      </div>

      <div className="cc-world-controls">
        <p className="cc-world-caption">
          {!webglSupported
            ? 'Static gift presentation (WebGL unavailable).'
            : reducedMotion
              ? 'Static gift presentation (reduced motion active).'
              : opened
                ? 'Your gift is unwrapped.'
                : 'Unwrapping your gift…'}
        </p>

        <div className="cc-world-actions">
          {!opened && !isStaticMode ? (
            <Button onClick={handleSkipAnimation} size="sm" type="button" variant="ghost">
              Skip animation
            </Button>
          ) : null}

          {webglSupported && !reducedMotion ? (
            <Button onClick={handleReplay} size="sm" type="button" variant="secondary">
              Replay reveal
            </Button>
          ) : null}

          {webglSupported && !reducedMotion && !preferStatic && opened ? (
            <Button onClick={handleSkipAnimation} size="sm" type="button" variant="ghost">
              Static view
            </Button>
          ) : null}
        </div>
      </div>

      <div aria-live="polite" className="reveal-keepsake reveal-stage-animated">
        {opened || isStaticMode ? (
          <>
            <StatusBadge label="Your Assigned Christmas Child" tone="accent" />
            <h2 className="reveal-child-name">{childName}</h2>
            <p className="reveal-child-reg">{childRegNo}</p>
            {exchangeNote ? (
              <p className="muted-note" style={{ marginTop: '0.75rem' }}>
                {exchangeNote}
              </p>
            ) : null}
          </>
        ) : (
          <>
            <StatusBadge label="Opening Gift" tone="neutral" />
            <p className="muted-note" style={{ marginTop: '0.75rem' }}>
              Warm light is gathering inside your gift box…
            </p>
          </>
        )}
      </div>
    </div>
  );
}
