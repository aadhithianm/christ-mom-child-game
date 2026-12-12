import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Component, type RefObject, type ReactNode, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { GroundPuffRequest, PointerTarget, ScrollChoreographyState } from '../interactions';
import { CameraRig } from './CameraRig';
import { LightingRig } from './LightingRig';
import { SantaSleighRig } from './SantaSleighRig';
import { getScenePalette } from './scenePalette';
import { VillageEnvironment } from './VillageEnvironment';
import type { WorldSceneMode } from './VillageStaticFallback';

interface CanvasErrorBoundaryProps {
  fallback: ReactNode;
  children: ReactNode;
}

interface CanvasErrorBoundaryState {
  hasError: boolean;
}

class CanvasErrorBoundary extends Component<CanvasErrorBoundaryProps, CanvasErrorBoundaryState> {
  state: CanvasErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): CanvasErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

interface ScrollSceneCoordinatorProps {
  scrollRef?: RefObject<ScrollChoreographyState>;
  reducedMotion: boolean;
}

/**
 * Mounted first in Canvas so useFrame damps raw scroll progress (~6/s,
 * instant under reducedMotion) and updates CSS --p once per frame with zero
 * React state updates before CameraRig, SantaSleighRig, and VillageEnvironment read it.
 */
function ScrollSceneCoordinator({ scrollRef, reducedMotion }: ScrollSceneCoordinatorProps) {
  const { invalidate } = useThree();

  useEffect(() => {
    if (!reducedMotion || typeof window === 'undefined') {
      return;
    }

    const handleScrollSync = () => {
      invalidate();
    };
    window.addEventListener('cc:scroll-progress', handleScrollSync);
    return () => {
      window.removeEventListener('cc:scroll-progress', handleScrollSync);
    };
  }, [reducedMotion, invalidate]);

  useFrame((_state, delta) => {
    if (!scrollRef) {
      return;
    }

    const s = scrollRef.current;
    if (reducedMotion) {
      s.smoothedProgress = s.progress;
    } else {
      const step = 1 - Math.exp(-Math.min(delta, 0.05) * 6);
      s.smoothedProgress += (s.progress - s.smoothedProgress) * step;
      if (Math.abs(s.progress - s.smoothedProgress) < 0.0002) {
        s.smoothedProgress = s.progress;
      }
    }

    if (typeof document !== 'undefined') {
      document.documentElement.style.setProperty('--p', s.smoothedProgress.toFixed(4));
      document.documentElement.classList.toggle('cc-scroll-started', s.smoothedProgress >= 0.02);
    }
  });

  return null;
}

export interface VillageCanvasProps {
  mode: WorldSceneMode;
  variant?: 'compact' | 'immersive';
  replayKey: number;
  isPaused: boolean;
  isMobile: boolean;
  reducedMotion?: boolean;
  effectsEnabled?: boolean;
  pointerRef?: RefObject<PointerTarget>;
  scrollRef?: RefObject<ScrollChoreographyState>;
  warmedLanterns?: readonly string[];
  heroWindowsLit?: boolean;
  chimneyPuffToken?: number;
  skyStarToken?: number;
  groundPuff?: GroundPuffRequest;
  treeChimeCount?: number;
  waveTriggerToken?: number;
  onCanvasReady?: () => void;
  onContextLost?: () => void;
  onGiftActivate?: () => void;
  onToggleLantern?: (lanternId: string) => void;
  onToggleWindows?: () => void;
  onChimneyPuff?: () => void;
  onSkyStar?: () => void;
  onGroundSnowPuff?: (x: number, z: number) => void;
  onTreeChime?: () => void;
  onWaveTriggered?: () => void;
  fallback: ReactNode;
  onEnvelopeDelivered?: () => void;
}

export default function VillageCanvas({
  mode,
  variant = 'compact',
  replayKey,
  isPaused,
  isMobile,
  reducedMotion = false,
  effectsEnabled = true,
  pointerRef,
  scrollRef,
  warmedLanterns = [],
  heroWindowsLit = false,
  chimneyPuffToken = 0,
  skyStarToken = 0,
  groundPuff,
  treeChimeCount = 0,
  waveTriggerToken = 0,
  onCanvasReady,
  onContextLost,
  onGiftActivate,
  onToggleLantern,
  onToggleWindows,
  onChimneyPuff,
  onSkyStar,
  onGroundSnowPuff,
  onTreeChime,
  onWaveTriggered,
  fallback,
  onEnvelopeDelivered,
}: VillageCanvasProps) {
  const palette = useMemo(() => getScenePalette(), []);
  const contextCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      contextCleanupRef.current?.();
    };
  }, []);

  return (
    <CanvasErrorBoundary fallback={fallback}>
      <div
        className="cc-world-canvas-wrap"
        style={{ pointerEvents: variant === 'immersive' ? 'auto' : 'none' }}
      >
        <Canvas
          aria-hidden="true"
          camera={{ position: [1.6, 2.55, 11.4], fov: isMobile ? 42 : 38 }}
          dpr={isMobile ? [1, 1.25] : [1, 1.75]}
          frameloop={isPaused || reducedMotion ? 'demand' : 'always'}
          gl={{
            antialias: !isMobile,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.12,
          }}
          onCreated={({ gl }) => {
            contextCleanupRef.current?.();
            const domEl = gl.domElement;
            const handleContextLost = (event: Event) => {
              event.preventDefault();
              onContextLost?.();
            };
            domEl.addEventListener('webglcontextlost', handleContextLost);
            contextCleanupRef.current = () => {
              domEl.removeEventListener('webglcontextlost', handleContextLost);
            };
            onCanvasReady?.();
          }}
          shadows={!isMobile && variant === 'immersive' ? 'soft' : false}
        >
          <color args={[palette.deepForestHex]} attach="background" />
          <fog args={[palette.deepForestHex, 15, 38]} attach="fog" />

          <ScrollSceneCoordinator reducedMotion={reducedMotion} scrollRef={scrollRef} />
          <LightingRig
            enableHeroShadow={!isMobile && variant === 'immersive'}
            lanternWarmthCount={warmedLanterns.length}
            scrollRef={scrollRef}
          />

          <CameraRig
            isMobile={isMobile}
            isPaused={isPaused}
            mode={mode}
            pointerRef={pointerRef}
            reducedMotion={reducedMotion}
            scrollRef={scrollRef}
            variant={variant}
          />
          <VillageEnvironment
            chimneyPuffToken={chimneyPuffToken}
            effectsEnabled={effectsEnabled}
            groundPuff={groundPuff}
            heroWindowsLit={heroWindowsLit}
            isMobile={isMobile}
            isPaused={isPaused}
            mode={mode}
            onChimneyPuff={onChimneyPuff}
            onGroundSnowPuff={onGroundSnowPuff}
            onSkyStar={onSkyStar}
            onToggleLantern={onToggleLantern}
            onToggleWindows={onToggleWindows}
            onTreeChime={onTreeChime}
            reducedMotion={reducedMotion}
            scrollRef={scrollRef}
            skyStarToken={skyStarToken}
            treeChimeCount={treeChimeCount}
            warmedLanterns={warmedLanterns}
          />
          <SantaSleighRig
            effectsEnabled={effectsEnabled}
            isMobile={isMobile}
            isPaused={isPaused}
            mode={mode}
            onEnvelopeDelivered={onEnvelopeDelivered}
            onGiftActivate={onGiftActivate}
            onWaveTriggered={onWaveTriggered}
            pointerRef={pointerRef}
            reducedMotion={reducedMotion}
            replayKey={replayKey}
            scrollRef={scrollRef}
            waveTriggerToken={waveTriggerToken}
          />
        </Canvas>
      </div>
    </CanvasErrorBoundary>
  );
}
