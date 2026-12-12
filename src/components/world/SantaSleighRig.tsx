import { useFrame } from '@react-three/fiber';
import gsap from 'gsap';
import { type RefObject, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { PointerTarget, ScrollChoreographyState } from '../interactions';
import { useOptionalGlbScene } from './glbAssets';
import { getRadialGlowTexture } from './radialGlowTexture';
import { getScenePalette } from './scenePalette';
import {
  HERO_DOORSTEP_POS,
  computeGiftTimelineState,
  computeSleighProgressU,
  createStorySleighCurve,
  rangeProgress,
} from './scrollTimeline';
import type { WorldSceneMode } from './VillageStaticFallback';

interface SantaSleighRigProps {
  mode: WorldSceneMode;
  replayKey: number;
  isPaused: boolean;
  isMobile: boolean;
  reducedMotion?: boolean;
  effectsEnabled?: boolean;
  pointerRef?: RefObject<PointerTarget>;
  scrollRef?: RefObject<ScrollChoreographyState>;
  waveTriggerToken?: number;
  onGiftActivate?: () => void;
  onWaveTriggered?: () => void;
  onEnvelopeDelivered?: () => void;
}

interface WaitingFlightState {
  progress: number;
  visible: boolean;
}

const POINTER_INACTIVITY_HANDOFF_MS = 2600;
const PROXIMITY_WAVE_COOLDOWN_MS = 5500;
const PROXIMITY_ENTER_RADIUS = 0.34;
const PROXIMITY_EXIT_RADIUS = 0.56;

function ProceduralReindeer({ position }: { position: [number, number, number] }) {
  const palette = useMemo(() => getScenePalette(), []);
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
        <meshStandardMaterial color={palette.goldHex} roughness={0.6} />
      </mesh>
      <mesh position={[0.24, 0.48, -0.05]}>
        <boxGeometry args={[0.04, 0.16, 0.04]} />
        <meshStandardMaterial color={palette.goldHex} roughness={0.6} />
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
      <group position={position} scale={[0.44, 0.44, 0.44]}>
        <primitive object={cloned} />
      </group>
    );
  }
  return <ProceduralReindeer position={position} />;
}

/**
 * Sole coordinator of Santa's sleigh formation and doorstep gift delivery.
 * In landing mode, position, tangent, hover poise, and doorstep gift trajectory
 * derive deterministically from scrollRef.current.smoothedProgress (single-writer).
 * In waiting mode (/dashboard), keeps a subtle distant GSAP pass.
 */
export function SantaSleighRig({
  mode,
  replayKey,
  isPaused,
  isMobile,
  reducedMotion = false,
  effectsEnabled = true,
  pointerRef,
  scrollRef,
  waveTriggerToken = 0,
  onGiftActivate,
  onWaveTriggered,
  onEnvelopeDelivered,
}: SantaSleighRigProps) {
  const palette = useMemo(() => getScenePalette(), []);
  const glowMap = useMemo(() => getRadialGlowTexture(), []);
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

  // Inspect unrigged Santa GLB nodes cleanly without assuming skeletal rigging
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
  const giftGroupRef = useRef<THREE.Group>(null);
  const giftGlowRef = useRef<THREE.SpriteMaterial>(null);
  const giftHitMaterialRef = useRef<THREE.MeshBasicMaterial>(null);
  const trailRef = useRef<THREE.InstancedMesh>(null);
  const giftSparkleRef = useRef<THREE.InstancedMesh>(null);
  const wakeRef = useRef<THREE.InstancedMesh>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const onDeliveredRef = useRef(onEnvelopeDelivered);
  const deliveredReportedRef = useRef(false);
  const [giftHovered, setGiftHovered] = useState(false);

  useEffect(() => {
    onDeliveredRef.current = onEnvelopeDelivered;
  }, [onEnvelopeDelivered]);

  const waitingStateRef = useRef<WaitingFlightState>({
    progress: 0,
    visible: true,
  });

  const pointerDampRef = useRef({
    offsetX: 0,
    offsetY: 0,
    bankZ: 0,
    yawY: 0,
    inProximityZone: false,
    lastProximityWaveMs: -PROXIMITY_WAVE_COOLDOWN_MS,
    proximityWaveUntilMs: 0,
  });

  const landingCurve = useMemo(() => createStorySleighCurve(), []);
  const waitingCurve = useMemo(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-11.5, 4.4, -7.2),
        new THREE.Vector3(-3.5, 4.9, -6.8),
        new THREE.Vector3(3.5, 5.1, -6.8),
        new THREE.Vector3(11.5, 4.6, -7.5),
      ]),
    [],
  );

  const trailCount = isMobile ? 12 : 24;
  const sparkleBurstCount = isMobile ? 10 : 16;
  const wakeCount = isMobile ? 6 : 12;
  const sparkleSeeds = useMemo(
    () =>
      Array.from({ length: sparkleBurstCount }, (_, i) => ({
        angle: (i / sparkleBurstCount) * Math.PI * 2,
        radius: 0.35 + ((i * 37) % 10) * 0.045,
        height: 0.45 + ((i * 29) % 10) * 0.065,
      })),
    [sparkleBurstCount],
  );
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const lookTarget = useMemo(() => new THREE.Vector3(), []);
  const targetSleighPos = useMemo(() => new THREE.Vector3(), []);

  // GSAP only runs on compact Dashboard (/dashboard waiting mode); landing mode is 100% scroll-driven
  useEffect(() => {
    if (mode !== 'waiting') {
      return;
    }

    const state = waitingStateRef.current;
    state.progress = 0;
    state.visible = true;

    const ctx = gsap.context(() => {
      const timeline = gsap.timeline({
        paused: isPaused,
        onComplete: () => {
          state.visible = false;
        },
      });

      timeline.to(state, {
        progress: 1,
        duration: 6.2,
        ease: 'power1.inOut',
      });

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
    const dampState = pointerDampRef.current;
    const clampedDelta = Math.min(delta, 0.05);
    const nowMs = performance.now();

    let u = 0;
    let visible = false;
    let landingProgress = 0;

    if (mode === 'waiting') {
      u = waitingStateRef.current.progress;
      visible = waitingStateRef.current.visible;
    } else {
      landingProgress = scrollRef?.current.smoothedProgress ?? 0;
      const computed = computeSleighProgressU(landingProgress);
      u = computed.u;
      visible = computed.visible;
    }

    if (sleigh) {
      sleigh.visible = visible;
      if (visible) {
        const activeCurve = mode === 'waiting' ? waitingCurve : landingCurve;
        const basePos = activeCurve.getPoint(THREE.MathUtils.clamp(u, 0, 1));
        const tangent = activeCurve.getTangent(THREE.MathUtils.clamp(u, 0, 1));

        const hoverBob =
          mode === 'landing' && effectsEnabled && !reducedMotion && !isPaused
            ? Math.sin(rootState.clock.elapsedTime * 1.65) * 0.08
            : 0;

        const pointer = pointerRef?.current;
        const pointerFresh =
          mode === 'landing' &&
          !isMobile &&
          !reducedMotion &&
          effectsEnabled &&
          Boolean(pointer?.active) &&
          nowMs - (pointer?.lastActiveMs ?? 0) < POINTER_INACTIVITY_HANDOFF_MS;

        const scrollFactor = scrollRef?.current.isScrolling ? 0.35 : 1.0;
        const desiredOffsetX =
          pointerFresh && pointer
            ? THREE.MathUtils.clamp(pointer.x * 1.45 * scrollFactor, -1.6, 1.6)
            : 0;
        const desiredOffsetY =
          pointerFresh && pointer
            ? THREE.MathUtils.clamp(pointer.y * 0.65 * scrollFactor, -0.7, 0.7)
            : 0;
        const desiredBankZ =
          pointerFresh && pointer
            ? THREE.MathUtils.clamp(-pointer.x * 0.2 * scrollFactor, -0.24, 0.24)
            : 0;
        const desiredYawY =
          pointerFresh && pointer
            ? THREE.MathUtils.clamp(pointer.x * 0.22 * scrollFactor, -0.28, 0.28)
            : 0;

        const damp = 1 - Math.exp(-clampedDelta * 5.8);
        dampState.offsetX = THREE.MathUtils.lerp(dampState.offsetX, desiredOffsetX, damp);
        dampState.offsetY = THREE.MathUtils.lerp(dampState.offsetY, desiredOffsetY, damp);
        dampState.bankZ = THREE.MathUtils.lerp(dampState.bankZ, desiredBankZ, damp);
        dampState.yawY = THREE.MathUtils.lerp(dampState.yawY, desiredYawY, damp);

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

        const dashSurgeX =
          !reducedMotion && nowMs < dampState.proximityWaveUntilMs
            ? Math.sin(((dampState.proximityWaveUntilMs - nowMs) / 1350) * Math.PI) * 0.42
            : 0;

        targetSleighPos.set(
          basePos.x + dampState.offsetX + dashSurgeX,
          basePos.y + dampState.offsetY + hoverBob,
          basePos.z,
        );

        sleigh.position.copy(targetSleighPos);
        lookTarget.copy(targetSleighPos).add(tangent);
        sleigh.lookAt(lookTarget);
        sleigh.rotateY(-Math.PI / 2 + dampState.yawY);
        sleigh.rotateZ(dampState.bankZ);
        sleigh.scale.setScalar(mode === 'waiting' ? 0.56 : 0.85);
      }
    }

    const proximityWave =
      !reducedMotion && nowMs < dampState.proximityWaveUntilMs
        ? Math.sin(((dampState.proximityWaveUntilMs - nowMs) / 1250) * Math.PI * 3) * 0.52
        : 0;

    if (waveArmRef.current) {
      waveArmRef.current.rotation.z = proximityWave;
    }
    if (santaWaveNode) {
      santaWaveNode.rotation.z = proximityWave;
    }

    // Bounded golden sparkle trail behind sleigh runners (disabled under reducedMotion)
    const trail = trailRef.current;
    if (trail) {
      const elapsed = rootState.clock.elapsedTime;
      const showTrail = visible && effectsEnabled && !reducedMotion && !isPaused;
      for (let idx = 0; idx < trailCount; idx += 1) {
        if (!showTrail || !sleigh) {
          dummy.scale.setScalar(0);
        } else {
          const age = (idx / trailCount + elapsed * 0.42) % 1;
          dummy.position.set(
            sleigh.position.x - 0.85 - age * 1.9,
            sleigh.position.y + 0.14 + Math.sin(elapsed * 2.1 + idx) * 0.08,
            sleigh.position.z + Math.cos(idx * 1.7 + elapsed) * 0.22,
          );
          const fadeScale = (1 - age) * 0.044;
          dummy.scale.setScalar(Math.max(0.008, fadeScale));
        }
        dummy.updateMatrix();
        trail.setMatrixAt(idx, dummy.matrix);
      }
      trail.instanceMatrix.needsUpdate = true;
    }

    // Doorstep Gift delivery driven purely by smoothed scroll progress (0.55..0.66)
    const giftGroup = giftGroupRef.current;
    if (giftGroup) {
      if (mode !== 'landing') {
        giftGroup.visible = false;
      } else {
        const giftState = computeGiftTimelineState(landingProgress);
        giftGroup.visible = giftState.visible;
        if (giftState.visible) {
          giftGroup.position.set(
            giftState.position[0],
            giftState.position[1],
            giftState.position[2],
          );
          const spinRemaining = 1 - giftState.dropProgress;
          giftGroup.rotation.set(
            giftState.dropProgress * 2.2 * spinRemaining,
            giftState.dropProgress * 1.6 * spinRemaining + (giftHovered ? 0.25 : 0),
            0,
          );
          const pulse =
            giftState.landed && !reducedMotion && effectsEnabled
              ? 1 + Math.sin(rootState.clock.elapsedTime * 2.8) * 0.06
              : 1;
          giftGroup.scale.setScalar((giftHovered ? 1.12 : 1) * pulse);

          if (giftGlowRef.current) {
            const pulseAlpha =
              giftState.landed && !reducedMotion && effectsEnabled
                ? 0.42 + (Math.sin(rootState.clock.elapsedTime * 2.8) * 0.5 + 0.5) * 0.35
                : giftState.sparkleIntensity;
            giftGlowRef.current.opacity = Math.min(0.95, pulseAlpha);
          }

          if (giftState.landed && !deliveredReportedRef.current) {
            deliveredReportedRef.current = true;
            onDeliveredRef.current?.();
          } else if (!giftState.landed && deliveredReportedRef.current) {
            deliveredReportedRef.current = false;
          }
        }
      }
    }

    // Pooled doorstep gift landing sparkle burst (0.65 -> 0.84)
    const burstMesh = giftSparkleRef.current;
    if (burstMesh) {
      const sp =
        mode === 'landing' && !reducedMotion && effectsEnabled
          ? rangeProgress(landingProgress, 0.65, 0.19)
          : 0;
      const active = sp > 0 && sp < 1;
      for (let idx = 0; idx < sparkleBurstCount; idx += 1) {
        if (!active) {
          dummy.scale.setScalar(0);
        } else {
          const seed = sparkleSeeds[idx];
          dummy.position.set(
            HERO_DOORSTEP_POS.x + Math.cos(seed.angle) * seed.radius * sp,
            HERO_DOORSTEP_POS.y + seed.height * sp - sp * sp * 0.35,
            HERO_DOORSTEP_POS.z + Math.sin(seed.angle) * seed.radius * 0.65 * sp,
          );
          dummy.scale.setScalar((1 - sp) * 0.042);
        }
        dummy.updateMatrix();
        burstMesh.setMatrixAt(idx, dummy.matrix);
      }
      burstMesh.instanceMatrix.needsUpdate = true;
    }

    // Gentle snow wake swirling beneath low sleigh pass (0.40 -> 0.62)
    const wakeMesh = wakeRef.current;
    if (wakeMesh) {
      const wp =
        mode === 'landing' && !reducedMotion && effectsEnabled
          ? rangeProgress(landingProgress, 0.4, 0.22)
          : 0;
      const wakeActive = visible && wp > 0 && wp < 1;
      const elapsed = rootState.clock.elapsedTime;
      for (let idx = 0; idx < wakeCount; idx += 1) {
        if (!wakeActive || !sleigh) {
          dummy.scale.setScalar(0);
        } else {
          const offset = (idx / wakeCount - 0.5) * 2.2;
          dummy.position.set(
            sleigh.position.x + offset,
            0.12 + Math.abs(Math.sin(elapsed * 2.4 + idx)) * 0.18,
            sleigh.position.z + Math.cos(idx * 1.9 + elapsed) * 0.35,
          );
          dummy.scale.setScalar((1 - Math.abs(wp - 0.5) * 1.6) * 0.05);
        }
        dummy.updateMatrix();
        wakeMesh.setMatrixAt(idx, dummy.matrix);
      }
      wakeMesh.instanceMatrix.needsUpdate = true;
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
          <group position={[-0.1, 0, 0]} scale={[0.68, 0.68, 0.68]}>
            <primitive object={sleighModel} />
          </group>
        ) : (
          <>
            <mesh position={[-0.15, 0.22, 0]}>
              <boxGeometry args={[1.05, 0.38, 0.62]} />
              <meshStandardMaterial color={palette.cranberryHex} roughness={0.55} />
            </mesh>
            <mesh position={[-0.15, 0.02, 0.26]}>
              <boxGeometry args={[1.28, 0.05, 0.05]} />
              <meshStandardMaterial color={palette.goldHex} metalness={0.45} roughness={0.35} />
            </mesh>
            <mesh position={[-0.15, 0.02, -0.26]}>
              <boxGeometry args={[1.28, 0.05, 0.05]} />
              <meshStandardMaterial color={palette.goldHex} metalness={0.45} roughness={0.35} />
            </mesh>
          </>
        )}

        {santaModel ? (
          <group
            position={[-0.14, 0.56, 0]}
            rotation={[0, Math.PI / 2, 0]}
            scale={[0.38, 0.38, 0.38]}
          >
            <primitive object={santaModel} />
          </group>
        ) : (
          <group position={[0.04, 0.42, 0]}>
            <mesh position={[0, 0.16, 0]}>
              <cylinderGeometry args={[0.16, 0.2, 0.34, 10]} />
              <meshStandardMaterial color={palette.cranberryHex} roughness={0.7} />
            </mesh>
            <mesh position={[0, 0.44, 0]}>
              <sphereGeometry args={[0.13, 10, 10]} />
              <meshStandardMaterial color={palette.ivoryHex} roughness={0.75} />
            </mesh>
            <group position={[0.05, 0.26, 0.17]} ref={waveArmRef}>
              <mesh position={[0.08, 0.1, 0]}>
                <boxGeometry args={[0.1, 0.24, 0.09]} />
                <meshStandardMaterial color={palette.cranberryHex} roughness={0.7} />
              </mesh>
            </group>
          </group>
        )}

        {/* Golden harness link */}
        <mesh position={[0.64, 0.28, 0.14]}>
          <boxGeometry args={[0.56, 0.018, 0.018]} />
          <meshStandardMaterial
            color={palette.goldHex}
            emissive={palette.goldHex}
            emissiveIntensity={0.4}
          />
        </mesh>
        <mesh position={[0.64, 0.28, -0.14]}>
          <boxGeometry args={[0.56, 0.018, 0.018]} />
          <meshStandardMaterial
            color={palette.goldHex}
            emissive={palette.goldHex}
            emissiveIntensity={0.4}
          />
        </mesh>

        {/* Normalized GLB / fallback Reindeer team */}
        <ReindeerMember position={[1.15, 0.02, 0.18]} template={reindeerTemplate} />
        <ReindeerMember position={[1.15, 0.02, -0.18]} template={reindeerTemplate} />
        {!isMobile && (
          <>
            <ReindeerMember position={[1.82, 0.05, 0.18]} template={reindeerTemplate} />
            <ReindeerMember position={[1.82, 0.05, -0.18]} template={reindeerTemplate} />
            {/* Moving sleigh lantern illuminating cottage roofs on desktop pass */}
            <pointLight
              color={palette.warmGlowHex}
              decay={2}
              distance={8.5}
              intensity={1.4}
              position={[0.45, 0.35, 0]}
            />
          </>
        )}
      </group>

      {/* Bounded instanced golden sparkle trail */}
      <instancedMesh args={[undefined, undefined, trailCount]} ref={trailRef}>
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial
          color={palette.ivoryHex}
          emissive={palette.goldHex}
          emissiveIntensity={1.5}
        />
      </instancedMesh>

      {/* Pooled doorstep landing sparkle burst */}
      <instancedMesh args={[undefined, undefined, sparkleBurstCount]} ref={giftSparkleRef}>
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color={palette.goldHex} opacity={0.9} transparent />
      </instancedMesh>

      {/* Subtle snow wake under low sleigh pass */}
      <instancedMesh args={[undefined, undefined, wakeCount]} ref={wakeRef}>
        <sphereGeometry args={[1, 5, 5]} />
        <meshBasicMaterial color={palette.ivoryHex} opacity={0.45} transparent />
      </instancedMesh>

      {/* Scroll-delivered Doorstep Gift with generous invisible >=44px hit proxy */}
      <group ref={giftGroupRef} visible={false}>
        <mesh>
          <boxGeometry args={[0.3, 0.3, 0.3]} />
          <meshStandardMaterial color={palette.cranberryHex} roughness={0.55} />
        </mesh>
        <mesh>
          <boxGeometry args={[0.32, 0.32, 0.06]} />
          <meshStandardMaterial color={palette.goldHex} metalness={0.35} roughness={0.35} />
        </mesh>
        <mesh>
          <boxGeometry args={[0.06, 0.32, 0.32]} />
          <meshStandardMaterial color={palette.goldHex} metalness={0.35} roughness={0.35} />
        </mesh>
        <mesh position={[-0.05, 0.17, 0]}>
          <sphereGeometry args={[0.05, 10, 8]} />
          <meshStandardMaterial color={palette.goldHex} roughness={0.4} />
        </mesh>
        <mesh position={[0.05, 0.17, 0]}>
          <sphereGeometry args={[0.05, 10, 8]} />
          <meshStandardMaterial color={palette.goldHex} roughness={0.4} />
        </mesh>

        {/* Warm gold halo pulsing on landing */}
        <sprite scale={[1.3, 1.3, 1]}>
          <spriteMaterial
            blending={THREE.AdditiveBlending}
            color={palette.goldHex}
            depthWrite={false}
            map={glowMap}
            opacity={0.35}
            ref={giftGlowRef}
            transparent
          />
        </sprite>

        {/* Invisible >=44px screen-space interactive hit proxy */}
        <mesh
          onClick={(e) => {
            if (mode === 'landing' && onGiftActivate) {
              e.stopPropagation();
              onGiftActivate();
            }
          }}
          onPointerOut={() => {
            setGiftHovered(false);
            document.body.style.cursor = 'auto';
          }}
          onPointerOver={(e) => {
            if (mode === 'landing' && onGiftActivate) {
              e.stopPropagation();
              setGiftHovered(true);
              document.body.style.cursor = 'pointer';
            }
          }}
        >
          <sphereGeometry args={[0.56, 12, 12]} />
          <meshBasicMaterial
            colorWrite={false}
            depthWrite={false}
            opacity={0}
            ref={giftHitMaterialRef}
            transparent
          />
        </mesh>
      </group>
    </>
  );
}
