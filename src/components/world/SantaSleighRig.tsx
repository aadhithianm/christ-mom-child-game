import { useFrame } from '@react-three/fiber';
import gsap from 'gsap';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { WorldSceneMode } from './VillageStaticFallback';

interface SantaSleighRigProps {
  mode: WorldSceneMode;
  replayKey: number;
  isPaused: boolean;
  isMobile: boolean;
  onEnvelopeDelivered?: () => void;
}

interface FlightAnimationState {
  progress: number;
  waveAngle: number;
  envelopeProgress: number;
  envelopeOpacity: number;
  visible: boolean;
}

function Reindeer({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {/* Body */}
      <mesh position={[0, 0.16, 0]}>
        <boxGeometry args={[0.42, 0.22, 0.18]} />
        <meshStandardMaterial color="#7a4f32" roughness={0.85} />
      </mesh>
      {/* Neck & head */}
      <mesh position={[0.22, 0.3, 0]} rotation={[0, 0, -0.35]}>
        <boxGeometry args={[0.14, 0.24, 0.14]} />
        <meshStandardMaterial color="#7a4f32" roughness={0.85} />
      </mesh>
      {/* Antlers */}
      <mesh position={[0.24, 0.48, 0.05]}>
        <boxGeometry args={[0.04, 0.16, 0.04]} />
        <meshStandardMaterial color="#d6ad60" roughness={0.6} />
      </mesh>
      <mesh position={[0.24, 0.48, -0.05]}>
        <boxGeometry args={[0.04, 0.16, 0.04]} />
        <meshStandardMaterial color="#d6ad60" roughness={0.6} />
      </mesh>
    </group>
  );
}

export function SantaSleighRig({
  mode,
  replayKey,
  isPaused,
  isMobile,
  onEnvelopeDelivered,
}: SantaSleighRigProps) {
  const sleighGroupRef = useRef<THREE.Group>(null);
  const waveArmRef = useRef<THREE.Group>(null);
  const envelopeRef = useRef<THREE.Group>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const onDeliveredRef = useRef(onEnvelopeDelivered);

  useEffect(() => {
    onDeliveredRef.current = onEnvelopeDelivered;
  }, [onEnvelopeDelivered]);

  const flightStateRef = useRef<FlightAnimationState>({
    progress: 0,
    waveAngle: 0,
    envelopeProgress: 0,
    envelopeOpacity: 0,
    visible: true,
  });

  const flightCurve = useMemo(() => {
    if (mode === 'waiting') {
      return new THREE.CatmullRomCurve3([
        new THREE.Vector3(-11.5, 4.4, -7.2),
        new THREE.Vector3(-3.5, 4.9, -6.8),
        new THREE.Vector3(3.5, 5.1, -6.8),
        new THREE.Vector3(11.5, 4.6, -7.5),
      ]);
    }

    return new THREE.CatmullRomCurve3([
      new THREE.Vector3(-10.5, 4.2, -2.5),
      new THREE.Vector3(-3.2, 3.3, 0.8),
      new THREE.Vector3(0.4, 2.75, 1.9),
      new THREE.Vector3(4.2, 3.6, 0.4),
      new THREE.Vector3(11.5, 4.9, -2.4),
    ]);
  }, [mode]);

  const lookTarget = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    const state = flightStateRef.current;
    state.progress = 0;
    state.waveAngle = 0;
    state.envelopeProgress = 0;
    state.envelopeOpacity = 0;
    state.visible = true;

    const ctx = gsap.context(() => {
      const timeline = gsap.timeline({
        paused: isPaused,
        onComplete: () => {
          state.visible = false;
        },
      });

      if (mode === 'waiting') {
        timeline.to(state, {
          progress: 1,
          duration: 6.2,
          ease: 'power1.inOut',
        });
      } else {
        timeline
          .to(state, {
            progress: 0.48,
            duration: 2.5,
            ease: 'power2.out',
          })
          .to(state, {
            waveAngle: 0.72,
            duration: 0.42,
            yoyo: true,
            repeat: 3,
            ease: 'sine.inOut',
          })
          .to(
            state,
            {
              envelopeOpacity: 1,
              duration: 0.25,
            },
            '-=0.5',
          )
          .to(state, {
            envelopeProgress: 1,
            duration: 1.4,
            ease: 'power2.inOut',
            onComplete: () => {
              onDeliveredRef.current?.();
            },
          })
          .to(
            state,
            {
              envelopeOpacity: 0,
              duration: 0.35,
            },
            '-=0.25',
          )
          .to(
            state,
            {
              progress: 1,
              duration: 2.3,
              ease: 'power2.in',
            },
            '-=1.0',
          );
      }

      timelineRef.current = timeline;
    });

    return () => {
      timelineRef.current = null;
      ctx.revert();
    };
  }, [mode, replayKey, isPaused]);

  useEffect(() => {
    timelineRef.current?.paused(isPaused);
  }, [isPaused]);

  useFrame(() => {
    const sleigh = sleighGroupRef.current;
    const state = flightStateRef.current;

    if (!sleigh) {
      return;
    }

    sleigh.visible = state.visible;
    if (state.visible) {
      const t = THREE.MathUtils.clamp(state.progress, 0, 1);
      const pos = flightCurve.getPointAt(t);
      const tangent = flightCurve.getTangentAt(t);

      sleigh.position.copy(pos);
      lookTarget.copy(pos).add(tangent);
      sleigh.lookAt(lookTarget);
      // Orient +X forward along tangent (since sleigh geometry points along +X)
      sleigh.rotateY(-Math.PI / 2);
      sleigh.scale.setScalar(mode === 'waiting' ? 0.56 : 0.92);
    }

    if (waveArmRef.current) {
      waveArmRef.current.rotation.z = state.waveAngle;
    }

    const envelope = envelopeRef.current;
    if (envelope) {
      envelope.visible = mode === 'landing' && state.envelopeOpacity > 0.02;
      if (envelope.visible) {
        const startX = 0.25;
        const startY = 2.9;
        const startZ = 1.95;
        const p = state.envelopeProgress;
        envelope.position.set(
          THREE.MathUtils.lerp(startX, 0.0, p),
          THREE.MathUtils.lerp(startY, 1.35, p) + Math.sin(p * Math.PI) * 0.55,
          THREE.MathUtils.lerp(startZ, 5.2, p),
        );
        envelope.rotation.set(p * 0.4, p * Math.PI * 0.5, 0);
        envelope.scale.setScalar(0.85 + p * 0.45);
      }
    }
  });

  return (
    <>
      <group ref={sleighGroupRef}>
        {/* Sleigh hull */}
        <mesh position={[-0.15, 0.22, 0]}>
          <boxGeometry args={[1.05, 0.38, 0.62]} />
          <meshStandardMaterial color="#8d2638" roughness={0.55} />
        </mesh>
        {/* Gold runners */}
        <mesh position={[-0.15, 0.02, 0.26]}>
          <boxGeometry args={[1.28, 0.05, 0.05]} />
          <meshStandardMaterial color="#d6ad60" metalness={0.45} roughness={0.35} />
        </mesh>
        <mesh position={[-0.15, 0.02, -0.26]}>
          <boxGeometry args={[1.28, 0.05, 0.05]} />
          <meshStandardMaterial color="#d6ad60" metalness={0.45} roughness={0.35} />
        </mesh>

        {/* Gift bag in rear */}
        <mesh position={[-0.45, 0.48, 0]}>
          <dodecahedronGeometry args={[0.25, 0]} />
          <meshStandardMaterial color="#12372a" roughness={0.8} />
        </mesh>

        {/* Stylized Santa figure */}
        <group position={[0.06, 0.44, 0]}>
          <mesh position={[0, 0.16, 0]}>
            <cylinderGeometry args={[0.16, 0.2, 0.34, 10]} />
            <meshStandardMaterial color="#8d2638" roughness={0.7} />
          </mesh>
          {/* Head & beard */}
          <mesh position={[0, 0.44, 0]}>
            <sphereGeometry args={[0.13, 10, 10]} />
            <meshStandardMaterial color="#f8f2e7" roughness={0.75} />
          </mesh>
          {/* Hat */}
          <mesh position={[-0.02, 0.6, 0]} rotation={[0, 0, 0.2]}>
            <coneGeometry args={[0.12, 0.24, 8]} />
            <meshStandardMaterial color="#8d2638" roughness={0.7} />
          </mesh>
          {/* Waving arm */}
          <group position={[0.05, 0.26, 0.17]} ref={waveArmRef}>
            <mesh position={[0.08, 0.1, 0]}>
              <boxGeometry args={[0.1, 0.24, 0.09]} />
              <meshStandardMaterial color="#8d2638" roughness={0.7} />
            </mesh>
          </group>
        </group>

        {/* Golden harness link */}
        <mesh position={[0.7, 0.24, 0.14]}>
          <boxGeometry args={[0.7, 0.02, 0.02]} />
          <meshStandardMaterial color="#d6ad60" emissive="#d6ad60" emissiveIntensity={0.4} />
        </mesh>
        <mesh position={[0.7, 0.24, -0.14]}>
          <boxGeometry args={[0.7, 0.02, 0.02]} />
          <meshStandardMaterial color="#d6ad60" emissive="#d6ad60" emissiveIntensity={0.4} />
        </mesh>

        {/* Reindeer team */}
        <Reindeer position={[1.15, 0.05, 0.18]} />
        <Reindeer position={[1.15, 0.05, -0.18]} />
        {!isMobile && (
          <>
            <Reindeer position={[1.75, 0.08, 0.18]} />
            <Reindeer position={[1.75, 0.08, -0.18]} />
          </>
        )}

        {/* Golden sleigh trail particles */}
        <mesh position={[-0.95, 0.18, 0.14]}>
          <octahedronGeometry args={[0.06, 0]} />
          <meshStandardMaterial color="#f8f2e7" emissive="#d6ad60" emissiveIntensity={1.5} />
        </mesh>
        <mesh position={[-1.25, 0.22, -0.12]}>
          <octahedronGeometry args={[0.045, 0]} />
          <meshStandardMaterial color="#f8f2e7" emissive="#d6ad60" emissiveIntensity={1.3} />
        </mesh>
      </group>

      {/* Detaching envelope */}
      <group ref={envelopeRef} visible={false}>
        <mesh>
          <boxGeometry args={[0.42, 0.28, 0.04]} />
          <meshStandardMaterial color="#f8f2e7" roughness={0.5} />
        </mesh>
        {/* Cranberry wax seal */}
        <mesh position={[0, 0, 0.025]}>
          <cylinderGeometry args={[0.055, 0.055, 0.02, 12]} />
          <meshStandardMaterial color="#8d2638" roughness={0.45} />
        </mesh>
      </group>
    </>
  );
}
