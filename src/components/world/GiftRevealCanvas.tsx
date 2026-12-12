import { Canvas, useFrame, useThree } from '@react-three/fiber';
import gsap from 'gsap';
import { Component, useEffect, useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';

interface CanvasErrorBoundaryProps {
  fallback: ReactNode;
  children: ReactNode;
}

interface CanvasErrorBoundaryState {
  hasError: boolean;
}

class GiftCanvasErrorBoundary extends Component<
  CanvasErrorBoundaryProps,
  CanvasErrorBoundaryState
> {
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

interface GiftAnimationState {
  cameraZ: number;
  cameraY: number;
  ribbonScale: number;
  lidLift: number;
  lidTilt: number;
  warmLight: number;
  sparkleSpread: number;
}

interface GiftStageProps {
  replayKey: number;
  isPaused: boolean;
  isMobile: boolean;
  onRevealComplete?: () => void;
}

function GiftBoxStage({ replayKey, isPaused, isMobile, onRevealComplete }: GiftStageProps) {
  const { camera } = useThree();
  const lidGroupRef = useRef<THREE.Group>(null);
  const ribbonRef = useRef<THREE.Group>(null);
  const innerLightRef = useRef<THREE.PointLight>(null);
  const sparklesRef = useRef<THREE.InstancedMesh>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const onCompleteRef = useRef(onRevealComplete);

  useEffect(() => {
    onCompleteRef.current = onRevealComplete;
  }, [onRevealComplete]);

  const animStateRef = useRef<GiftAnimationState>({
    cameraZ: 6.4,
    cameraY: 2.35,
    ribbonScale: 1,
    lidLift: 0,
    lidTilt: 0,
    warmLight: 0.2,
    sparkleSpread: 0.1,
  });

  const sparkleCount = isMobile ? 16 : 32;
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const sparkleSeeds = useMemo(
    () =>
      Array.from({ length: sparkleCount }, (_, index) => {
        const angle = (index / sparkleCount) * Math.PI * 2;
        const radius = 0.65 + (index % 5) * 0.22;
        const baseY = 0.7 + (index % 4) * 0.28;
        return { angle, radius, baseY };
      }),
    [sparkleCount],
  );

  useEffect(() => {
    const state = animStateRef.current;
    state.cameraZ = 6.4;
    state.cameraY = 2.35;
    state.ribbonScale = 1;
    state.lidLift = 0;
    state.lidTilt = 0;
    state.warmLight = 0.2;
    state.sparkleSpread = 0.1;

    const ctx = gsap.context(() => {
      const timeline = gsap.timeline({
        paused: isPaused,
        onComplete: () => {
          onCompleteRef.current?.();
        },
      });

      timeline
        .to(state, {
          cameraZ: 4.9,
          cameraY: 1.9,
          duration: 1.0,
          ease: 'power2.inOut',
        })
        .to(state, {
          ribbonScale: 1.16,
          sparkleSpread: 0.65,
          duration: 0.75,
          ease: 'power2.out',
        })
        .to(state, {
          lidLift: 0.78,
          lidTilt: -0.45,
          warmLight: 4.5,
          sparkleSpread: 1.15,
          duration: 1.15,
          ease: 'power2.out',
        });

      timelineRef.current = timeline;
    });

    return () => {
      timelineRef.current = null;
      ctx.revert();
    };
  }, [replayKey, isPaused]);

  useEffect(() => {
    timelineRef.current?.paused(isPaused);
  }, [isPaused]);

  useFrame(({ clock }) => {
    const state = animStateRef.current;
    camera.position.set(0, state.cameraY, state.cameraZ);
    camera.lookAt(0, 0.75, 0);

    if (ribbonRef.current) {
      ribbonRef.current.scale.setScalar(state.ribbonScale);
    }

    if (lidGroupRef.current) {
      lidGroupRef.current.position.y = 1.18 + state.lidLift;
      lidGroupRef.current.rotation.x = state.lidTilt;
    }

    if (innerLightRef.current) {
      innerLightRef.current.intensity = state.warmLight;
    }

    const mesh = sparklesRef.current;
    if (mesh) {
      const elapsed = isPaused ? 0 : clock.elapsedTime;
      sparkleSeeds.forEach((seed, idx) => {
        const theta = seed.angle + elapsed * 0.25;
        const r = seed.radius * state.sparkleSpread;
        dummy.position.set(
          Math.cos(theta) * r,
          seed.baseY + Math.sin(elapsed * 0.8 + idx) * 0.12 + state.lidLift * 0.45,
          Math.sin(theta) * r,
        );
        dummy.scale.setScalar(state.lidLift > 0.05 ? 0.045 : 0.025);
        dummy.updateMatrix();
        mesh.setMatrixAt(idx, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* Snowy pedestal */}
      <mesh position={[0, -0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[3.4, 32]} />
        <meshStandardMaterial color="#12372a" roughness={0.92} />
      </mesh>

      {/* Emerald gift box base */}
      <mesh position={[0, 0.58, 0]}>
        <boxGeometry args={[1.6, 1.12, 1.6]} />
        <meshStandardMaterial color="#12372a" roughness={0.62} />
      </mesh>

      {/* Gold vertical ribbons */}
      <group ref={ribbonRef}>
        <mesh position={[0, 0.58, 0]}>
          <boxGeometry args={[0.24, 1.14, 1.63]} />
          <meshStandardMaterial color="#d6ad60" metalness={0.4} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.58, 0]}>
          <boxGeometry args={[1.63, 1.14, 0.24]} />
          <meshStandardMaterial color="#d6ad60" metalness={0.4} roughness={0.35} />
        </mesh>
      </group>

      {/* Animated lid and cranberry-gold bow */}
      <group position={[0, 1.18, 0]} ref={lidGroupRef}>
        <mesh>
          <boxGeometry args={[1.74, 0.24, 1.74]} />
          <meshStandardMaterial color="#164435" roughness={0.58} />
        </mesh>
        <mesh>
          <boxGeometry args={[0.25, 0.26, 1.76]} />
          <meshStandardMaterial color="#d6ad60" metalness={0.4} roughness={0.35} />
        </mesh>
        <mesh>
          <boxGeometry args={[1.76, 0.26, 0.25]} />
          <meshStandardMaterial color="#d6ad60" metalness={0.4} roughness={0.35} />
        </mesh>
        {/* Bow loops */}
        <mesh position={[-0.22, 0.22, 0]} rotation={[0, 0, 0.45]}>
          <torusGeometry args={[0.18, 0.055, 8, 18]} />
          <meshStandardMaterial color="#8d2638" roughness={0.5} />
        </mesh>
        <mesh position={[0.22, 0.22, 0]} rotation={[0, 0, -0.45]}>
          <torusGeometry args={[0.18, 0.055, 8, 18]} />
          <meshStandardMaterial color="#8d2638" roughness={0.5} />
        </mesh>
      </group>

      {/* Warm internal gift glow */}
      <pointLight
        color="#f8d88e"
        distance={6}
        intensity={0.2}
        position={[0, 1.05, 0]}
        ref={innerLightRef}
      />

      {/* Restrained golden sparkle instances */}
      <instancedMesh args={[undefined, undefined, sparkleCount]} ref={sparklesRef}>
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#f8f2e7" emissive="#d6ad60" emissiveIntensity={1.6} />
      </instancedMesh>
    </group>
  );
}

export interface GiftRevealCanvasProps {
  replayKey: number;
  isPaused: boolean;
  isMobile: boolean;
  fallback: ReactNode;
  onRevealComplete?: () => void;
}

export default function GiftRevealCanvas({
  replayKey,
  isPaused,
  isMobile,
  fallback,
  onRevealComplete,
}: GiftRevealCanvasProps) {
  return (
    <GiftCanvasErrorBoundary fallback={fallback}>
      <div className="cc-world-canvas-wrap">
        <Canvas
          aria-hidden="true"
          camera={{ position: [0, 2.35, 6.4], fov: isMobile ? 45 : 38 }}
          dpr={isMobile ? [1, 1.25] : [1, 1.75]}
          frameloop={isPaused ? 'demand' : 'always'}
          gl={{ antialias: !isMobile, powerPreference: 'high-performance' }}
          shadows={false}
        >
          <color args={['#09251d']} attach="background" />
          <hemisphereLight args={['#a9bfae', '#09251d', 0.78]} />
          <directionalLight color="#f8f2e7" intensity={0.95} position={[4, 7, 5]} />
          <GiftBoxStage
            isMobile={isMobile}
            isPaused={isPaused}
            onRevealComplete={onRevealComplete}
            replayKey={replayKey}
          />
        </Canvas>
      </div>
    </GiftCanvasErrorBoundary>
  );
}
