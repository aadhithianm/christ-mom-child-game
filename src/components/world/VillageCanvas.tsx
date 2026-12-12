import { Canvas } from '@react-three/fiber';
import { Component, type RefObject, type ReactNode } from 'react';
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
  replayKey: number;
  isPaused: boolean;
  isMobile: boolean;
  effectsEnabled?: boolean;
  pointerRef?: RefObject<PointerTarget>;
  scrollRef?: RefObject<ScrollChoreographyState>;
  fallback: ReactNode;
  onEnvelopeDelivered?: () => void;
}

export default function VillageCanvas({
  mode,
  replayKey,
  isPaused,
  isMobile,
  effectsEnabled = true,
  pointerRef,
  scrollRef,
  fallback,
  onEnvelopeDelivered,
}: VillageCanvasProps) {
  return (
    <CanvasErrorBoundary fallback={fallback}>
      <div className="cc-world-canvas-wrap" style={{ pointerEvents: 'none' }}>
        <Canvas
          aria-hidden="true"
          camera={{ position: [0, 2.85, 10.4], fov: isMobile ? 46 : 40 }}
          dpr={isMobile ? [1, 1.25] : [1, 1.75]}
          frameloop={isPaused ? 'demand' : 'always'}
          gl={{ antialias: !isMobile, powerPreference: 'high-performance' }}
          shadows={false}
        >
          <color args={['#09251d']} attach="background" />
          <fog args={['#09251d', 14, 34]} attach="fog" />

          {/* Strictly budgeted 3-light rig */}
          <hemisphereLight args={['#a9bfae', '#09251d', 0.72]} />
          <directionalLight color="#f8f2e7" intensity={0.95} position={[6, 9, 7]} />
          <pointLight color="#d6ad60" distance={10} intensity={2.2} position={[0, 2.2, 0.5]} />

          <CameraRig isMobile={isMobile} isPaused={isPaused} mode={mode} scrollRef={scrollRef} />
          <VillageEnvironment isMobile={isMobile} isPaused={isPaused} mode={mode} />
          <SantaSleighRig
            effectsEnabled={effectsEnabled}
            isMobile={isMobile}
            isPaused={isPaused}
            mode={mode}
            onEnvelopeDelivered={onEnvelopeDelivered}
            pointerRef={pointerRef}
            replayKey={replayKey}
            scrollRef={scrollRef}
          />
        </Canvas>
      </div>
    </CanvasErrorBoundary>
  );
}
