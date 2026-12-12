import { Canvas } from '@react-three/fiber';
import { Component, type RefObject, type ReactNode } from 'react';
import * as THREE from 'three';
import type { PointerTarget, ScrollChoreographyState } from '../interactions';
import { CameraRig } from './CameraRig';
import { SantaSleighRig } from './SantaSleighRig';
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

export interface VillageCanvasProps {
  mode: WorldSceneMode;
  variant?: 'compact' | 'immersive';
  replayKey: number;
  isPaused: boolean;
  isMobile: boolean;
  effectsEnabled?: boolean;
  pointerRef?: RefObject<PointerTarget>;
  scrollRef?: RefObject<ScrollChoreographyState>;
  warmedLanterns?: readonly string[];
  treeChimeCount?: number;
  waveTriggerToken?: number;
  onToggleLantern?: (lanternId: string) => void;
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
  effectsEnabled = true,
  pointerRef,
  scrollRef,
  warmedLanterns = [],
  treeChimeCount = 0,
  waveTriggerToken = 0,
  onToggleLantern,
  onTreeChime,
  onWaveTriggered,
  fallback,
  onEnvelopeDelivered,
}: VillageCanvasProps) {
  const lanternBoost = warmedLanterns.length * 0.9;

  return (
    <CanvasErrorBoundary fallback={fallback}>
      <div
        className="cc-world-canvas-wrap"
        style={{ pointerEvents: variant === 'immersive' ? 'auto' : 'none' }}
      >
        <Canvas
          aria-hidden="true"
          camera={{ position: [0, 2.85, 10.4], fov: isMobile ? 46 : 40 }}
          dpr={isMobile ? [1, 1.25] : [1, 1.75]}
          frameloop={isPaused ? 'demand' : 'always'}
          gl={{
            antialias: !isMobile,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.12,
          }}
          shadows={false}
        >
          <color args={['#09251d']} attach="background" />
          <fog args={['#09251d', 13, 32]} attach="fog" />

          {/* Strictly budgeted 3-light rig */}
          <hemisphereLight args={['#b8cfc0', '#09251d', 0.85]} />
          <directionalLight color="#f8f2e7" intensity={1.1} position={[6, 9, 7]} />
          <pointLight
            color="#d6ad60"
            distance={12}
            intensity={2.4 + lanternBoost}
            position={[0, 2.3, 0.6]}
          />

          <CameraRig
            isMobile={isMobile}
            isPaused={isPaused}
            mode={mode}
            pointerRef={pointerRef}
            scrollRef={scrollRef}
            variant={variant}
          />
          <VillageEnvironment
            isMobile={isMobile}
            isPaused={isPaused}
            mode={mode}
            onToggleLantern={onToggleLantern}
            onTreeChime={onTreeChime}
            treeChimeCount={treeChimeCount}
            warmedLanterns={warmedLanterns}
          />
          <SantaSleighRig
            effectsEnabled={effectsEnabled}
            isMobile={isMobile}
            isPaused={isPaused}
            mode={mode}
            onEnvelopeDelivered={onEnvelopeDelivered}
            onWaveTriggered={onWaveTriggered}
            pointerRef={pointerRef}
            replayKey={replayKey}
            scrollRef={scrollRef}
            waveTriggerToken={waveTriggerToken}
          />
        </Canvas>
      </div>
    </CanvasErrorBoundary>
  );
}
