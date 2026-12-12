import { useFrame } from '@react-three/fiber';
import { type RefObject, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { ScrollChoreographyState } from '../interactions';
import { useOptionalGlbScene } from './glbAssets';
import { getRadialGlowTexture } from './radialGlowTexture';
import { getScenePalette, type ScenePalette } from './scenePalette';
import { computeWindowWarmth } from './scrollTimeline';
import { SnowSystem } from './SnowSystem';
import type { WorldSceneMode } from './VillageStaticFallback';

interface VillageEnvironmentProps {
  mode: WorldSceneMode;
  isMobile: boolean;
  isPaused: boolean;
  reducedMotion?: boolean;
  effectsEnabled?: boolean;
  scrollRef?: RefObject<ScrollChoreographyState>;
  warmedLanterns?: readonly string[];
  treeChimeCount?: number;
  onToggleLantern?: (lanternId: string) => void;
  onTreeChime?: () => void;
}

interface TreePlacement {
  x: number;
  z: number;
  scale: number;
}

// Clear central sightline so foreground Hero Cottage doorstep & left/right story cards stay unobstructed
const DESKTOP_TREES: readonly TreePlacement[] = [
  { x: -6.8, z: -4.2, scale: 1.15 },
  { x: -5.4, z: -2.1, scale: 0.95 },
  { x: -4.6, z: -5.8, scale: 1.25 },
  { x: -3.2, z: -4.5, scale: 0.85 },
  { x: 3.4, z: -4.6, scale: 0.9 },
  { x: 4.9, z: -5.6, scale: 1.2 },
  { x: 5.7, z: -2.4, scale: 1.0 },
  { x: 6.9, z: -4.1, scale: 1.1 },
  { x: -6.2, z: 0.8, scale: 0.9 },
  { x: 6.3, z: 0.6, scale: 0.92 },
  { x: -2.1, z: -6.5, scale: 1.3 },
  { x: 2.2, z: -6.3, scale: 1.18 },
  { x: -7.6, z: -1.4, scale: 1.05 },
  { x: 7.5, z: -1.6, scale: 1.08 },
];

const MOBILE_TREES: readonly TreePlacement[] = DESKTOP_TREES.slice(0, 7);

/**
 * Code-built Hero Delivery Cottage centered at [0, 0, 0] (Change #3):
 * starts dark under snowy moonlight and transitions window glass & doorstep
 * lantern warmth deterministically from 0.68 -> 0.80 as Santa delivers the gift.
 */
function HeroDeliveryHouse({
  mode,
  palette,
  scrollRef,
  lanternWarmthCount,
}: {
  mode: WorldSceneMode;
  palette: ScenePalette;
  scrollRef?: RefObject<ScrollChoreographyState>;
  lanternWarmthCount: number;
}) {
  const leftWindowMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const rightWindowMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const transomMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const doorstepGlowRef = useRef<THREE.SpriteMaterial>(null);

  const offColor = useMemo(() => new THREE.Color(palette.windowOffHex), [palette.windowOffHex]);
  const onColor = useMemo(() => new THREE.Color(palette.windowOnHex), [palette.windowOnHex]);
  const workingColor = useMemo(() => new THREE.Color(), []);
  const glowMap = useMemo(() => getRadialGlowTexture(), []);

  useFrame(() => {
    const baseWarmth =
      mode === 'waiting'
        ? 0.8
        : scrollRef
          ? computeWindowWarmth(scrollRef.current.smoothedProgress)
          : 0;
    const totalWarmth = Math.min(1.2, baseWarmth + lanternWarmthCount * 0.12);

    workingColor.copy(offColor).lerp(onColor, Math.min(1, totalWarmth));

    for (const mat of [
      leftWindowMatRef.current,
      rightWindowMatRef.current,
      transomMatRef.current,
    ]) {
      if (mat) {
        mat.color.copy(workingColor);
        mat.emissive.copy(onColor);
        mat.emissiveIntensity = totalWarmth * 1.9;
      }
    }

    if (doorstepGlowRef.current) {
      doorstepGlowRef.current.opacity = totalWarmth * 0.45;
    }
  });

  return (
    <group position={[0, 0, 0]}>
      {/* Stone plinth & walls */}
      <mesh position={[0, 0.1, 0]}>
        <boxGeometry args={[2.55, 0.2, 1.95]} />
        <meshStandardMaterial color={palette.forestHex} roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.86, 0]}>
        <boxGeometry args={[2.35, 1.32, 1.78]} />
        <meshStandardMaterial color={palette.plasterHex} roughness={0.86} />
      </mesh>

      {/* Pitched cranberry roof + snow cap */}
      <mesh position={[0, 1.95, 0]} rotation={[0, Math.PI / 4, 0]} scale={[1.28, 1, 1.05]}>
        <coneGeometry args={[1.5, 1.0, 4]} />
        <meshStandardMaterial color={palette.cranberryHex} roughness={0.78} />
      </mesh>
      <mesh position={[0, 2.02, 0]} rotation={[0, Math.PI / 4, 0]} scale={[1.22, 0.94, 1.0]}>
        <coneGeometry args={[1.42, 0.92, 4]} />
        <meshStandardMaterial
          color={palette.snowHex}
          emissive={palette.snowEmissiveHex}
          emissiveIntensity={0.22}
          roughness={0.9}
        />
      </mesh>

      {/* Brick chimney + snow cap */}
      <mesh position={[0.68, 2.02, -0.22]}>
        <boxGeometry args={[0.3, 0.82, 0.3]} />
        <meshStandardMaterial color={palette.cranberryHex} roughness={0.88} />
      </mesh>
      <mesh position={[0.68, 2.45, -0.22]}>
        <boxGeometry args={[0.36, 0.08, 0.36]} />
        <meshStandardMaterial color={palette.snowHex} roughness={0.9} />
      </mesh>

      {/* Snow-trimmed doorstep landing pad + stone step (target for gift drop at z=1.38) */}
      <mesh position={[0, 0.06, 1.34]}>
        <boxGeometry args={[1.08, 0.12, 0.68]} />
        <meshStandardMaterial color={palette.snowHex} roughness={0.88} />
      </mesh>
      <mesh position={[0, 0.03, 1.72]}>
        <boxGeometry args={[0.88, 0.06, 0.24]} />
        <meshStandardMaterial color={palette.mutedSageHex} roughness={0.92} />
      </mesh>

      {/* Front wood door, festive wreath, and transom light */}
      <mesh position={[0, 0.56, 0.9]}>
        <boxGeometry args={[0.48, 0.88, 0.06]} />
        <meshStandardMaterial color={palette.woodHex} roughness={0.75} />
      </mesh>
      <mesh position={[0, 0.72, 0.94]}>
        <torusGeometry args={[0.13, 0.03, 8, 18]} />
        <meshStandardMaterial color={palette.forestHex} roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.6, 0.94]}>
        <sphereGeometry args={[0.03, 8, 8]} />
        <meshStandardMaterial color={palette.cranberryHex} roughness={0.6} />
      </mesh>
      <mesh position={[0, 1.12, 0.9]}>
        <planeGeometry args={[0.36, 0.14]} />
        <meshStandardMaterial color={palette.windowOffHex} ref={transomMatRef} />
      </mesh>

      {/* Left & right mullioned cottage windows */}
      {[-0.68, 0.68].map((xOffset, idx) => (
        <group key={xOffset} position={[xOffset, 0.78, 0.9]}>
          <mesh position={[0, 0, -0.01]}>
            <boxGeometry args={[0.52, 0.52, 0.04]} />
            <meshStandardMaterial color={palette.woodHex} roughness={0.85} />
          </mesh>
          <mesh position={[0, 0, 0.015]}>
            <planeGeometry args={[0.4, 0.4]} />
            <meshStandardMaterial
              color={palette.windowOffHex}
              ref={idx === 0 ? leftWindowMatRef : rightWindowMatRef}
            />
          </mesh>
          <mesh position={[0, 0, 0.025]}>
            <boxGeometry args={[0.03, 0.42, 0.02]} />
            <meshStandardMaterial color={palette.woodHex} roughness={0.85} />
          </mesh>
          <mesh position={[0, 0, 0.025]}>
            <boxGeometry args={[0.42, 0.03, 0.02]} />
            <meshStandardMaterial color={palette.woodHex} roughness={0.85} />
          </mesh>
        </group>
      ))}

      {/* Soft radial additive window-spill halo */}
      <sprite position={[0, 0.72, 1.25]} scale={[2.6, 1.6, 1]}>
        <spriteMaterial
          blending={THREE.AdditiveBlending}
          color={palette.warmGlowHex}
          depthWrite={false}
          map={glowMap}
          opacity={0}
          ref={doorstepGlowRef}
          transparent
        />
      </sprite>
    </group>
  );
}

function GlbPineAccent({
  position,
  scale,
  template,
}: {
  position: [number, number, number];
  scale: number;
  template: THREE.Group;
}) {
  const cloned = useMemo(() => template.clone(true), [template]);
  return (
    <group position={position} scale={[scale, scale, scale]}>
      <primitive object={cloned} />
    </group>
  );
}

function BackgroundCottage({
  position,
  rotationY = 0,
  palette,
  roofColor,
  glbTemplate,
}: {
  position: [number, number, number];
  rotationY?: number;
  palette: ScenePalette;
  roofColor?: string;
  glbTemplate: THREE.Group | null;
}) {
  const cloned = useMemo(() => (glbTemplate ? glbTemplate.clone(true) : null), [glbTemplate]);

  if (cloned) {
    return (
      <group position={position} rotation={[0, rotationY, 0]} scale={[0.72, 0.72, 0.72]}>
        <primitive object={cloned} />
      </group>
    );
  }

  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={[0.85, 0.85, 0.85]}>
      <mesh position={[0, 0.55, 0]}>
        <boxGeometry args={[1.6, 1.1, 1.3]} />
        <meshStandardMaterial color={palette.forestHex} roughness={0.85} />
      </mesh>
      <mesh position={[0, 1.45, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[1.28, 0.85, 4]} />
        <meshStandardMaterial color={roofColor ?? palette.cranberryHex} roughness={0.75} />
      </mesh>
      <mesh position={[0, 1.52, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[1.18, 0.78, 4]} />
        <meshStandardMaterial color={palette.snowHex} roughness={0.92} />
      </mesh>
      <mesh position={[-0.38, 0.62, 0.66]}>
        <planeGeometry args={[0.32, 0.34]} />
        <meshStandardMaterial
          color={palette.ivoryHex}
          emissive={palette.goldHex}
          emissiveIntensity={0.85}
        />
      </mesh>
      <mesh position={[0.38, 0.62, 0.66]}>
        <planeGeometry args={[0.32, 0.34]} />
        <meshStandardMaterial
          color={palette.ivoryHex}
          emissive={palette.goldHex}
          emissiveIntensity={0.85}
        />
      </mesh>
    </group>
  );
}

function LanternPost({
  id,
  position,
  palette,
  warmed = false,
  interactive = false,
  onToggle,
}: {
  id?: string;
  position: [number, number, number];
  palette: ScenePalette;
  warmed?: boolean;
  interactive?: boolean;
  onToggle?: (lanternId: string) => void;
}) {
  const [hovered, setHovered] = useState(false);

  return (
    <group
      onClick={(e) => {
        if (interactive && id && onToggle) {
          e.stopPropagation();
          onToggle(id);
        }
      }}
      onPointerOut={() => {
        if (interactive) {
          setHovered(false);
          document.body.style.cursor = 'auto';
        }
      }}
      onPointerOver={(e) => {
        if (interactive) {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = 'pointer';
        }
      }}
      position={position}
      scale={hovered ? 1.08 : 1}
    >
      <mesh position={[0, 0.55, 0]}>
        <cylinderGeometry args={[0.03, 0.04, 1.1, 8]} />
        <meshStandardMaterial color={palette.woodHex} metalness={0.3} roughness={0.6} />
      </mesh>
      <mesh position={[0, 1.15, 0]}>
        <boxGeometry args={[0.16, 0.2, 0.16]} />
        <meshStandardMaterial
          color={palette.ivoryHex}
          emissive={warmed ? palette.warmGlowHex : palette.goldHex}
          emissiveIntensity={warmed ? 2.5 : hovered ? 1.9 : 1.35}
        />
      </mesh>
      <mesh position={[0, 1.29, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[0.14, 0.1, 4]} />
        <meshStandardMaterial color={palette.woodHex} roughness={0.7} />
      </mesh>
    </group>
  );
}

function CentralTree({
  position,
  palette,
  pineTemplate,
  chimeCount = 0,
  reducedMotion = false,
  onChime,
}: {
  position: [number, number, number];
  palette: ScenePalette;
  pineTemplate: THREE.Group | null;
  chimeCount?: number;
  reducedMotion?: boolean;
  onChime?: () => void;
}) {
  const treeRef = useRef<THREE.Group>(null);
  const chimeStartRef = useRef(0);
  const lastCountRef = useRef(chimeCount);
  const [hovered, setHovered] = useState(false);
  const cloned = useMemo(() => (pineTemplate ? pineTemplate.clone(true) : null), [pineTemplate]);

  useEffect(() => {
    if (chimeCount > lastCountRef.current) {
      lastCountRef.current = chimeCount;
      chimeStartRef.current = performance.now();
    }
  }, [chimeCount]);

  useFrame(() => {
    const group = treeRef.current;
    if (!group || reducedMotion) {
      if (group) {
        group.rotation.z = 0;
      }
      return;
    }
    const elapsed = (performance.now() - chimeStartRef.current) / 1000;
    if (elapsed > 0 && elapsed < 1.2) {
      const damp = Math.exp(-elapsed * 3.4);
      group.rotation.z = Math.sin(elapsed * 18) * 0.065 * damp;
    } else {
      group.rotation.z = THREE.MathUtils.lerp(group.rotation.z, 0, 0.15);
    }
  });

  return (
    <group
      onClick={(e) => {
        if (onChime) {
          e.stopPropagation();
          onChime();
        }
      }}
      onPointerOut={() => {
        if (onChime) {
          setHovered(false);
          document.body.style.cursor = 'auto';
        }
      }}
      onPointerOver={(e) => {
        if (onChime) {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = 'pointer';
        }
      }}
      position={position}
      ref={treeRef}
      scale={hovered ? 1.03 : 1}
    >
      {cloned ? (
        <group scale={[0.92, 0.92, 0.92]}>
          <primitive object={cloned} />
        </group>
      ) : (
        <>
          <mesh position={[0, 0.3, 0]}>
            <cylinderGeometry args={[0.14, 0.18, 0.6, 8]} />
            <meshStandardMaterial color={palette.woodHex} roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.95, 0]}>
            <coneGeometry args={[0.92, 1.1, 9]} />
            <meshStandardMaterial color={palette.forestHex} roughness={0.85} />
          </mesh>
          <mesh position={[0, 1.58, 0]}>
            <coneGeometry args={[0.7, 0.95, 9]} />
            <meshStandardMaterial color={palette.forestRoofHex} roughness={0.85} />
          </mesh>
          <mesh position={[0, 2.15, 0]}>
            <coneGeometry args={[0.45, 0.8, 9]} />
            <meshStandardMaterial color={palette.forestHex} roughness={0.85} />
          </mesh>
          <mesh position={[0, 2.66, 0]}>
            <octahedronGeometry args={[0.14, 0]} />
            <meshStandardMaterial
              color={palette.ivoryHex}
              emissive={palette.goldHex}
              emissiveIntensity={1.6}
            />
          </mesh>
        </>
      )}
    </group>
  );
}

function VillageClockTower({
  position,
  palette,
}: {
  position: [number, number, number];
  palette: ScenePalette;
}) {
  return (
    <group position={position}>
      <mesh position={[0, 1.25, 0]}>
        <boxGeometry args={[0.95, 2.5, 0.95]} />
        <meshStandardMaterial color={palette.forestHex} roughness={0.85} />
      </mesh>
      <mesh position={[0, 2.95, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[0.8, 1.05, 4]} />
        <meshStandardMaterial color={palette.cranberryHex} roughness={0.75} />
      </mesh>
      <mesh position={[0, 1.85, 0.49]}>
        <circleGeometry args={[0.28, 20]} />
        <meshStandardMaterial
          color={palette.ivoryHex}
          emissive={palette.goldHex}
          emissiveIntensity={0.85}
        />
      </mesh>
    </group>
  );
}

export function VillageEnvironment({
  mode,
  isMobile,
  isPaused,
  reducedMotion = false,
  effectsEnabled = true,
  scrollRef,
  warmedLanterns = [],
  treeChimeCount = 0,
  onToggleLantern,
  onTreeChime,
}: VillageEnvironmentProps) {
  const palette = useMemo(() => getScenePalette(), []);
  const cottageTemplate = useOptionalGlbScene('christmas_cottage.glb');
  const pineTemplate = useOptionalGlbScene('snow_covered_pine.glb');

  const treeCanopyRef = useRef<THREE.InstancedMesh>(null);
  const treeTrunkRef = useRef<THREE.InstancedMesh>(null);

  const trees = isMobile ? MOBILE_TREES : DESKTOP_TREES;
  const foregroundGlbPines = useMemo(
    () => (pineTemplate ? trees.slice(0, isMobile ? 3 : 6) : []),
    [pineTemplate, trees, isMobile],
  );
  const instancedBackdropTrees = useMemo(
    () => (pineTemplate ? trees.slice(isMobile ? 3 : 6) : trees),
    [pineTemplate, trees, isMobile],
  );

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    const canopy = treeCanopyRef.current;
    const trunk = treeTrunkRef.current;
    if (!canopy || !trunk) {
      return;
    }

    instancedBackdropTrees.forEach((tree, idx) => {
      dummy.position.set(tree.x, 0.25 * tree.scale, tree.z);
      dummy.scale.setScalar(tree.scale);
      dummy.rotation.set(0, idx * 0.6, 0);
      dummy.updateMatrix();
      trunk.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(tree.x, 1.05 * tree.scale, tree.z);
      dummy.scale.setScalar(tree.scale);
      dummy.updateMatrix();
      canopy.setMatrixAt(idx, dummy.matrix);
    });

    trunk.instanceMatrix.needsUpdate = true;
    canopy.instanceMatrix.needsUpdate = true;
  }, [instancedBackdropTrees, dummy]);

  return (
    <group>
      <SnowSystem
        effectsEnabled={effectsEnabled}
        isMobile={isMobile}
        isPaused={isPaused}
        reducedMotion={reducedMotion}
      />

      {/* Hero Delivery Cottage in foreground (windows warm deterministically across 0.68..0.80) */}
      <HeroDeliveryHouse
        lanternWarmthCount={warmedLanterns.length}
        mode={mode}
        palette={palette}
        scrollRef={scrollRef}
      />

      {/* Normalized GLB village houses framing the background arc */}
      <BackgroundCottage
        glbTemplate={cottageTemplate}
        palette={palette}
        position={[-4.5, 0, -3.2]}
        rotationY={0.42}
      />
      {mode === 'waiting' ? (
        <VillageClockTower palette={palette} position={[3.2, 0, -2.2]} />
      ) : (
        <BackgroundCottage
          glbTemplate={cottageTemplate}
          palette={palette}
          position={[4.6, 0, -3.5]}
          roofColor={palette.forestRoofHex}
          rotationY={-0.46}
        />
      )}

      {/* Interactive Central Village Pine */}
      <CentralTree
        chimeCount={treeChimeCount}
        onChime={onTreeChime}
        palette={palette}
        pineTemplate={pineTemplate}
        position={[-3.3, 0, -0.9]}
        reducedMotion={reducedMotion}
      />

      {/* Interactive Pathway Lanterns flanking Hero Cottage */}
      <LanternPost
        id="west"
        interactive={Boolean(onToggleLantern)}
        onToggle={onToggleLantern}
        palette={palette}
        position={[-1.55, 0, 1.85]}
        warmed={warmedLanterns.includes('west')}
      />
      <LanternPost
        id="east"
        interactive={Boolean(onToggleLantern)}
        onToggle={onToggleLantern}
        palette={palette}
        position={[1.55, 0, 1.85]}
        warmed={warmedLanterns.includes('east')}
      />

      {/* Cloned normalized GLB pines for midground detail */}
      {pineTemplate
        ? foregroundGlbPines.map((tree) => (
            <GlbPineAccent
              key={`${String(tree.x)}-${String(tree.z)}`}
              position={[tree.x, 0, tree.z]}
              scale={tree.scale * 0.68}
              template={pineTemplate}
            />
          ))
        : null}

      {/* Instanced procedural pine backdrop */}
      {instancedBackdropTrees.length > 0 ? (
        <>
          <instancedMesh
            args={[undefined, undefined, instancedBackdropTrees.length]}
            ref={treeTrunkRef}
          >
            <cylinderGeometry args={[0.08, 0.11, 0.5, 6]} />
            <meshStandardMaterial color={palette.woodHex} roughness={0.9} />
          </instancedMesh>
          <instancedMesh
            args={[undefined, undefined, instancedBackdropTrees.length]}
            ref={treeCanopyRef}
          >
            <coneGeometry args={[0.56, 1.45, 7]} />
            <meshStandardMaterial color={palette.forestHex} roughness={0.88} />
          </instancedMesh>
        </>
      ) : null}
    </group>
  );
}
