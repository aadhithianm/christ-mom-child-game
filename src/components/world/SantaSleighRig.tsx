import { useFrame } from '@react-three/fiber';
import gsap from 'gsap';
import { type RefObject, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { PointerTarget, ScrollChoreographyState } from '../interactions';
import { useOptionalGlbScene } from './glbAssets';
import type { WorldSceneMode } from './VillageStaticFallback';

interface SantaSleighRigProps {
  mode: WorldSceneMode;
  replayKey: number;
  isPaused: boolean;
  isMobile: boolean;
  effectsEnabled?: boolean;
  pointerRef?: RefObject<PointerTarget>;
  scrollRef?: RefObject<ScrollChoreographyState>;
  waveTriggerToken?: number;
  onWaveTriggered?: () => void;
  onEnvelopeDelivered?: () => void;
}

interface FlightAnimationState {
  progress: number;
  waveAngle: number;
  envelopeProgress: number;
  envelopeOpacity: number;
  visible: boolean;
}

const POINTER_INACTIVITY_HANDOFF_MS = 2600;
const PROXIMITY_WAVE_COOLDOWN_MS = 5500;
const PROXIMITY_ENTER_RADIUS = 0.34;
const PROXIMITY_EXIT_RADIUS = 0.56;

function ProceduralReindeer({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.16, 0]}>
        <boxGeometry args={[0.42, 0.22, 0.18]} />
        <meshStandardMaterial color="#7a4f32" roughness={0.85} />
      </mesh>
      <mesh position={[0.22, 0.3, 0]} rotation={[0, 0, -0.35]}>
        <boxGeometry args={[0.14, 0.24, 0.14]} />
        <meshStandardMaterial color="#7a4f32" roughness={0.85} />
      </mesh>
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

function ReindeerMember({
  position,
  template,
}: {
  position: [number, number, number];
  template: THREE.Group | null;
}) {
  const cloned = useMemo(() => (template ? template.clone(true) : null), [template]);
  if (cloned) {
    return (
      <group position={position} rotation={[0, Math.PI / 2, 0]} scale={[0.52, 0.52, 0.52]}>
        <primitive object={cloned} />
      </group>
    );
  }
  return <ProceduralReindeer position={position} />;
}

/**
 * Sole coordinator of sleigh formation transforms, blending pointer tracking
 * on desktop landing interactions with smooth autonomous flight fallback.
 *
 * Uses optional starter GLB packs (`santa_sleigh.glb`, `santa_claus.glb`,
 * `reindeer.glb`). Because `santa_claus.glb` is unrigged (0 animation clips),
 * greeting waves drive a bounded procedural rotation on named arm meshes
 * (`forearm_1` / `sleeve_1`) or the procedural arm fallback.
 */
export function SantaSleighRig({
  mode,
  replayKey,
  isPaused,
  isMobile,
  effectsEnabled = true,
  pointerRef,
  scrollRef,
  waveTriggerToken = 0,
  onWaveTriggered,
  onEnvelopeDelivered,
}: SantaSleighRigProps) {
  const sleighTemplate = useOptionalGlbScene('santa_sleigh.glb');
  const santaTemplate = useOptionalGlbScene('santa_claus.glb');
  const reindeerTemplate = useOptionalGlbScene('reindeer.glb');

  const sleighModel = useMemo(
    () => (sleighTemplate ? sleighTemplate.clone(true) : null),
    [sleighTemplate],
  );
  const santaModel = useMemo(
    () => (santaTemplate ? santaTemplate.clone(true) : null),
    [santaTemplate],
  );

  // Inspect unrigged Santa GLB nodes cleanly without assuming a skeleton exists
  const santaWaveNode = useMemo(() => {
    if (!santaModel) {
      return null;
    }
    return (
      santaModel.getObjectByName('forearm_1') ?? santaModel.getObjectByName('sleeve_1') ?? null
    );
  }, [santaModel]);

  const sleighGroupRef = useRef<THREE.Group>(null);
  const waveArmRef = useRef<THREE.Group>(null);
  const envelopeRef = useRef<THREE.Group>(null);
  const trailRef = useRef<THREE.InstancedMesh>(null);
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

  // Mutable damping & cooldown state (zero React state updates per frame)
  const pointerDampRef = useRef({
    offsetX: 0,
    offsetY: 0,
    bankZ: 0,
    yawY: 0,
    inProximityZone: false,
    lastProximityWaveMs: -PROXIMITY_WAVE_COOLDOWN_MS,
    proximityWaveUntilMs: 0,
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

  const trailCount = isMobile ? 12 : 24;
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const lookTarget = useMemo(() => new THREE.Vector3(), []);
  const targetSleighPos = useMemo(() => new THREE.Vector3(), []);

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
          // Keep sleigh parked smoothly at final autonomous cruise hover on landing when interactive
          if (mode === 'waiting') {
            state.visible = false;
          }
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
              progress: 0.56,
              duration: 1.6,
              ease: 'sine.inOut',
            },
            '-=0.6',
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

  const lastWaveTokenRef = useRef(waveTriggerToken);
  useEffect(() => {
    if (waveTriggerToken > lastWaveTokenRef.current) {
      lastWaveTokenRef.current = waveTriggerToken;
      pointerDampRef.current.proximityWaveUntilMs = performance.now() + 1350;
    }
  }, [waveTriggerToken]);

  useFrame((rootState, delta) => {
    const sleigh = sleighGroupRef.current;
    const state = flightStateRef.current;
    const dampState = pointerDampRef.current;

    if (!sleigh) {
      return;
    }

    sleigh.visible = state.visible;
    const clampedDelta = Math.min(delta, 0.05);
    const nowMs = performance.now();

    if (state.visible) {
      const t = THREE.MathUtils.clamp(state.progress, 0, 1);
      const basePos = flightCurve.getPointAt(t);
      const tangent = flightCurve.getTangentAt(t);

      // Gentle autonomous idle hover once landing delivery completes
      const idleBob =
        mode === 'landing' && t >= 0.55 ? Math.sin(rootState.clock.elapsedTime * 1.3) * 0.14 : 0;

      // Blend desktop pointer tracking smoothly with scroll attenuation & inactivity handoff
      const pointer = pointerRef?.current;
      const pointerFresh =
        mode === 'landing' &&
        !isMobile &&
        effectsEnabled &&
        Boolean(pointer?.active) &&
        nowMs - (pointer?.lastActiveMs ?? 0) < POINTER_INACTIVITY_HANDOFF_MS;

      const scrollFactor = scrollRef?.current.isScrolling ? 0.35 : 1.0;
      const desiredOffsetX =
        pointerFresh && pointer
          ? THREE.MathUtils.clamp(pointer.x * 2.25 * scrollFactor, -2.35, 2.35)
          : 0;
      const desiredOffsetY =
        pointerFresh && pointer
          ? THREE.MathUtils.clamp(pointer.y * 1.05 * scrollFactor, -1.1, 1.1)
          : 0;
      const desiredBankZ =
        pointerFresh && pointer
          ? THREE.MathUtils.clamp(-pointer.x * 0.24 * scrollFactor, -0.28, 0.28)
          : 0;
      const desiredYawY =
        pointerFresh && pointer
          ? THREE.MathUtils.clamp(pointer.x * 0.28 * scrollFactor, -0.32, 0.32)
          : 0;

      const damp = 1 - Math.exp(-clampedDelta * 5.8);
      dampState.offsetX = THREE.MathUtils.lerp(dampState.offsetX, desiredOffsetX, damp);
      dampState.offsetY = THREE.MathUtils.lerp(dampState.offsetY, desiredOffsetY, damp);
      dampState.bankZ = THREE.MathUtils.lerp(dampState.bankZ, desiredBankZ, damp);
      dampState.yawY = THREE.MathUtils.lerp(dampState.yawY, desiredYawY, damp);

      // Rate-limited proximity wave with hysteresis
      if (pointerFresh && pointer) {
        const distToSleighCenter = Math.hypot(pointer.x, pointer.y - 0.15);
        if (!dampState.inProximityZone && distToSleighCenter < PROXIMITY_ENTER_RADIUS) {
          dampState.inProximityZone = true;
          if (nowMs - dampState.lastProximityWaveMs > PROXIMITY_WAVE_COOLDOWN_MS) {
            dampState.lastProximityWaveMs = nowMs;
            dampState.proximityWaveUntilMs = nowMs + 1250;
          }
        } else if (dampState.inProximityZone && distToSleighCenter > PROXIMITY_EXIT_RADIUS) {
          dampState.inProximityZone = false;
        }
      }

      targetSleighPos.set(
        basePos.x + dampState.offsetX,
        basePos.y + dampState.offsetY + idleBob,
        basePos.z,
      );

      sleigh.position.copy(targetSleighPos);
      lookTarget.copy(targetSleighPos).add(tangent);
      sleigh.lookAt(lookTarget);
      sleigh.rotateY(-Math.PI / 2 + dampState.yawY);
      sleigh.rotateZ(dampState.bankZ);
      sleigh.scale.setScalar(mode === 'waiting' ? 0.56 : 0.92);
    }

    const proximityWave =
      nowMs < dampState.proximityWaveUntilMs
        ? Math.sin(((dampState.proximityWaveUntilMs - nowMs) / 1250) * Math.PI * 3) * 0.52
        : 0;
    const effectiveWaveAngle = state.waveAngle + proximityWave;

    if (waveArmRef.current) {
      waveArmRef.current.rotation.z = effectiveWaveAngle;
    }
    if (santaWaveNode) {
      santaWaveNode.rotation.z = effectiveWaveAngle;
    }

    // Bounded golden sparkle trail anchored safely behind sleigh runners
    const trail = trailRef.current;
    if (trail) {
      const elapsed = rootState.clock.elapsedTime;
      const showTrail = state.visible && effectsEnabled && !isPaused;
      for (let idx = 0; idx < trailCount; idx += 1) {
        if (!showTrail) {
          dummy.scale.setScalar(0);
        } else {
          const age = (idx / trailCount + elapsed * 0.42) % 1;
          dummy.position.set(
            sleigh.position.x - 0.85 - age * 1.9,
            sleigh.position.y + 0.14 + Math.sin(elapsed * 2.1 + idx) * 0.08,
            sleigh.position.z + Math.cos(idx * 1.7 + elapsed) * 0.22,
          );
          const fadeScale = (1 - age) * 0.048;
          dummy.scale.setScalar(Math.max(0.008, fadeScale));
        }
        dummy.updateMatrix();
        trail.setMatrixAt(idx, dummy.matrix);
      }
      trail.instanceMatrix.needsUpdate = true;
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
      <group
        onClick={(e) => {
          if (mode === 'landing' && onWaveTriggered) {
            e.stopPropagation();
            onWaveTriggered();
          }
        }}
        onPointerOut={() => {
          if (mode === 'landing' && onWaveTriggered) {
            document.body.style.cursor = 'auto';
          }
        }}
        onPointerOver={(e) => {
          if (mode === 'landing' && onWaveTriggered) {
            e.stopPropagation();
            document.body.style.cursor = 'pointer';
          }
        }}
        ref={sleighGroupRef}
      >
        {sleighModel ? (
          <group position={[-0.15, 0.05, 0]} rotation={[0, Math.PI / 2, 0]} scale={[0.7, 0.7, 0.7]}>
            <primitive object={sleighModel} />
          </group>
        ) : (
          <>
            <mesh position={[-0.15, 0.22, 0]}>
              <boxGeometry args={[1.05, 0.38, 0.62]} />
              <meshStandardMaterial color="#8d2638" roughness={0.55} />
            </mesh>
            <mesh position={[-0.15, 0.02, 0.26]}>
              <boxGeometry args={[1.28, 0.05, 0.05]} />
              <meshStandardMaterial color="#d6ad60" metalness={0.45} roughness={0.35} />
            </mesh>
            <mesh position={[-0.15, 0.02, -0.26]}>
              <boxGeometry args={[1.28, 0.05, 0.05]} />
              <meshStandardMaterial color="#d6ad60" metalness={0.45} roughness={0.35} />
            </mesh>
            <mesh position={[-0.45, 0.48, 0]}>
              <dodecahedronGeometry args={[0.25, 0]} />
              <meshStandardMaterial color="#12372a" roughness={0.8} />
            </mesh>
          </>
        )}

        {santaModel ? (
          <group
            position={[0.04, 0.25, 0]}
            rotation={[0, Math.PI / 2, 0]}
            scale={[0.52, 0.52, 0.52]}
          >
            <primitive object={santaModel} />
          </group>
        ) : (
          <group position={[0.06, 0.44, 0]}>
            <mesh position={[0, 0.16, 0]}>
              <cylinderGeometry args={[0.16, 0.2, 0.34, 10]} />
              <meshStandardMaterial color="#8d2638" roughness={0.7} />
            </mesh>
            <mesh position={[0, 0.44, 0]}>
              <sphereGeometry args={[0.13, 10, 10]} />
              <meshStandardMaterial color="#f8f2e7" roughness={0.75} />
            </mesh>
            <mesh position={[-0.02, 0.6, 0]} rotation={[0, 0, 0.2]}>
              <coneGeometry args={[0.12, 0.24, 8]} />
              <meshStandardMaterial color="#8d2638" roughness={0.7} />
            </mesh>
            <group position={[0.05, 0.26, 0.17]} ref={waveArmRef}>
              <mesh position={[0.08, 0.1, 0]}>
                <boxGeometry args={[0.1, 0.24, 0.09]} />
                <meshStandardMaterial color="#8d2638" roughness={0.7} />
              </mesh>
            </group>
          </group>
        )}

        {/* Golden harness link */}
        <mesh position={[0.7, 0.24, 0.14]}>
          <boxGeometry args={[0.7, 0.02, 0.02]} />
          <meshStandardMaterial color="#d6ad60" emissive="#d6ad60" emissiveIntensity={0.4} />
        </mesh>
        <mesh position={[0.7, 0.24, -0.14]}>
          <boxGeometry args={[0.7, 0.02, 0.02]} />
          <meshStandardMaterial color="#d6ad60" emissive="#d6ad60" emissiveIntensity={0.4} />
        </mesh>

        {/* Coherent Reindeer team */}
        <ReindeerMember position={[1.15, 0.05, 0.18]} template={reindeerTemplate} />
        <ReindeerMember position={[1.15, 0.05, -0.18]} template={reindeerTemplate} />
        {!isMobile && (
          <>
            <ReindeerMember position={[1.75, 0.08, 0.18]} template={reindeerTemplate} />
            <ReindeerMember position={[1.75, 0.08, -0.18]} template={reindeerTemplate} />
          </>
        )}
      </group>

      {/* Bounded instanced golden sparkle trail */}
      <instancedMesh args={[undefined, undefined, trailCount]} ref={trailRef}>
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#f8f2e7" emissive="#d6ad60" emissiveIntensity={1.5} />
      </instancedMesh>

      {/* Detaching envelope */}
      <group ref={envelopeRef} visible={false}>
        <mesh>
          <boxGeometry args={[0.42, 0.28, 0.04]} />
          <meshStandardMaterial color="#f8f2e7" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0, 0.025]}>
          <cylinderGeometry args={[0.055, 0.055, 0.02, 12]} />
          <meshStandardMaterial color="#8d2638" roughness={0.45} />
        </mesh>
      </group>
    </>
  );
}
