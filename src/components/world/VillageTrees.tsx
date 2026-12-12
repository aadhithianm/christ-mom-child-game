import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { ScenePalette } from './scenePalette';
import { VILLAGE_BARE_TREE_PLACEMENTS, VILLAGE_EVERGREEN_PLACEMENTS } from './villageLayout';

const SHED_PARTICLE_COUNT = 18;
const TREE_SHAKE_COOLDOWN_MS = 1000;

interface ShedClump {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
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

export function CentralTree({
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

/**
 * Instanced multi-tier evergreen forest (tall spruce, medium fir, saplings)
 * with per-tree click shake, snow-cover thinning + slow regrowth, pooled snow shedding,
 * and bare winter trees.
 */
export function VillageTrees({
  isMobile,
  palette,
  pineTemplate,
  treeChimeCount = 0,
  reducedMotion = false,
  effectsEnabled = true,
  onTreeChime,
}: {
  isMobile: boolean;
  palette: ScenePalette;
  pineTemplate: THREE.Group | null;
  treeChimeCount?: number;
  reducedMotion?: boolean;
  effectsEnabled?: boolean;
  onTreeChime?: () => void;
}) {
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const lowerCanopyRef = useRef<THREE.InstancedMesh>(null);
  const upperCanopyRef = useRef<THREE.InstancedMesh>(null);
  const snowMantleRef = useRef<THREE.InstancedMesh>(null);
  const snowShedRef = useRef<THREE.InstancedMesh>(null);
  const bareTrunkRef = useRef<THREE.InstancedMesh>(null);
  const bareLeftBranchRef = useRef<THREE.InstancedMesh>(null);
  const bareRightBranchRef = useRef<THREE.InstancedMesh>(null);

  const visiblePlacements = useMemo(
    () => (isMobile ? VILLAGE_EVERGREEN_PLACEMENTS.slice(0, 10) : VILLAGE_EVERGREEN_PLACEMENTS),
    [isMobile],
  );
  const foregroundGlbPines = useMemo(
    () => (pineTemplate ? visiblePlacements.slice(0, isMobile ? 2 : 4) : []),
    [pineTemplate, visiblePlacements, isMobile],
  );
  const instancedEvergreens = useMemo(
    () => (pineTemplate ? visiblePlacements.slice(isMobile ? 2 : 4) : visiblePlacements),
    [pineTemplate, visiblePlacements, isMobile],
  );
  const barePlacements = useMemo(
    () => (isMobile ? VILLAGE_BARE_TREE_PLACEMENTS.slice(0, 2) : VILLAGE_BARE_TREE_PLACEMENTS),
    [isMobile],
  );

  // Per-tree interactive shake & snow-cover state (refs only, zero per-frame React state)
  const shakeStartMsRef = useRef<number[]>([]);
  const snowThinRef = useRef<number[]>([]);
  const shedPoolRef = useRef<ShedClump[]>(
    Array.from({ length: SHED_PARTICLE_COUNT }, () => ({
      active: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      scale: 0,
    })),
  );
  const lastGlobalChimeRef = useRef(treeChimeCount);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const triggerInstanceShake = (idx: number, notifyParent: boolean) => {
    if (idx < 0 || idx >= instancedEvergreens.length) {
      return;
    }
    const tree = instancedEvergreens[idx];

    const now = performance.now();
    const lastMs = shakeStartMsRef.current[idx] ?? -TREE_SHAKE_COOLDOWN_MS;
    if (now - lastMs < TREE_SHAKE_COOLDOWN_MS) {
      return;
    }

    shakeStartMsRef.current[idx] = now;
    snowThinRef.current[idx] = 0.22;

    if (!reducedMotion && effectsEnabled) {
      const pool = shedPoolRef.current;
      let spawned = 0;
      for (let i = 0; i < pool.length && spawned < 6; i += 1) {
        const slot = pool[i];
        if (!slot.active) {
          const angle = (spawned / 6) * Math.PI * 2 + idx;
          slot.active = true;
          slot.x = tree.x + Math.cos(angle) * 0.28 * tree.scale;
          slot.y = 1.45 * tree.scale;
          slot.z = tree.z + Math.sin(angle) * 0.28 * tree.scale;
          slot.vx = Math.cos(angle) * 0.45;
          slot.vy = -0.3;
          slot.vz = Math.sin(angle) * 0.45;
          slot.scale = 0.045 * tree.scale;
          spawned += 1;
        }
      }
    }

    if (notifyParent) {
      onTreeChime?.();
    }
  };

  useEffect(() => {
    if (treeChimeCount > lastGlobalChimeRef.current) {
      lastGlobalChimeRef.current = treeChimeCount;
      triggerInstanceShake(0, false);
    }
  });

  useEffect(() => {
    const trunks = trunkRef.current;
    const lower = lowerCanopyRef.current;
    const upper = upperCanopyRef.current;
    const snow = snowMantleRef.current;
    if (!trunks || !lower || !upper || !snow) {
      return;
    }

    const deepPine = new THREE.Color(palette.deepForestHex).lerp(
      new THREE.Color(palette.forestHex),
      0.7,
    );
    const brightPine = new THREE.Color(palette.forestRoofHex);
    const instanceColor = new THREE.Color();

    instancedEvergreens.forEach((tree, idx) => {
      const s = tree.scale;
      dummy.position.set(tree.x, 0.24 * s, tree.z);
      dummy.scale.set(s, s, s);
      dummy.rotation.set(0, tree.rotationY, 0);
      dummy.updateMatrix();
      trunks.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(tree.x, 0.92 * s, tree.z);
      dummy.scale.set(s, s, s);
      dummy.rotation.set(0, tree.rotationY, 0);
      dummy.updateMatrix();
      lower.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(tree.x, 1.56 * s, tree.z);
      dummy.scale.set(s * 0.72, s * 0.85, s * 0.72);
      dummy.rotation.set(0, tree.rotationY + 0.4, 0);
      dummy.updateMatrix();
      upper.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(tree.x, 1.66 * s, tree.z);
      dummy.scale.set(s * 0.68, s * 0.78, s * 0.68);
      dummy.rotation.set(0, tree.rotationY + 0.4, 0);
      dummy.updateMatrix();
      snow.setMatrixAt(idx, dummy.matrix);

      instanceColor.copy(deepPine).lerp(brightPine, tree.tintMix);
      lower.setColorAt(idx, instanceColor);
      upper.setColorAt(idx, instanceColor);
    });

    trunks.instanceMatrix.needsUpdate = true;
    lower.instanceMatrix.needsUpdate = true;
    upper.instanceMatrix.needsUpdate = true;
    snow.instanceMatrix.needsUpdate = true;
    if (lower.instanceColor) lower.instanceColor.needsUpdate = true;
    if (upper.instanceColor) upper.instanceColor.needsUpdate = true;
  }, [instancedEvergreens, dummy, palette]);

  useEffect(() => {
    const bt = bareTrunkRef.current;
    const bl = bareLeftBranchRef.current;
    const br = bareRightBranchRef.current;
    if (!bt || !bl || !br) {
      return;
    }

    barePlacements.forEach((tree, idx) => {
      const s = tree.scale;
      dummy.position.set(tree.x, 0.72 * s, tree.z);
      dummy.scale.set(s, s, s);
      dummy.rotation.set(0, tree.rotationY, 0);
      dummy.updateMatrix();
      bt.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(tree.x - 0.16 * s, 1.18 * s, tree.z);
      dummy.scale.set(s, s, s);
      dummy.rotation.set(0, tree.rotationY, 0.55);
      dummy.updateMatrix();
      bl.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(tree.x + 0.16 * s, 1.24 * s, tree.z);
      dummy.scale.set(s, s, s);
      dummy.rotation.set(0, tree.rotationY, -0.5);
      dummy.updateMatrix();
      br.setMatrixAt(idx, dummy.matrix);
    });

    bt.instanceMatrix.needsUpdate = true;
    bl.instanceMatrix.needsUpdate = true;
    br.instanceMatrix.needsUpdate = true;
  }, [barePlacements, dummy]);

  useFrame((_state, delta) => {
    const lower = lowerCanopyRef.current;
    const upper = upperCanopyRef.current;
    const snow = snowMantleRef.current;
    const clampedDelta = Math.min(delta, 0.05);
    const now = performance.now();

    if (lower && upper && snow && !reducedMotion) {
      let dirty = false;
      for (let idx = 0; idx < instancedEvergreens.length; idx += 1) {
        const startMs = shakeStartMsRef.current[idx] ?? 0;
        const elapsed = (now - startMs) / 1000;
        const snowFactor = snowThinRef.current[idx] ?? 1;
        const shaking = startMs > 0 && elapsed < 1.1;

        if (shaking || snowFactor < 0.995) {
          dirty = true;
          const tree = instancedEvergreens[idx];
          const s = tree.scale;
          const amplitude = shaking
            ? Math.sin(elapsed * 24) * 0.065 * Math.exp(-elapsed * 3.8) * s
            : 0;
          const nextSnow = Math.min(1, snowFactor + clampedDelta * 0.14);
          snowThinRef.current[idx] = nextSnow;

          dummy.position.set(tree.x, 0.92 * s, tree.z);
          dummy.scale.set(s, s, s);
          dummy.rotation.set(0, tree.rotationY, amplitude);
          dummy.updateMatrix();
          lower.setMatrixAt(idx, dummy.matrix);

          dummy.position.set(tree.x, 1.56 * s, tree.z);
          dummy.scale.set(s * 0.72, s * 0.85, s * 0.72);
          dummy.rotation.set(0, tree.rotationY + 0.4, amplitude * 1.15);
          dummy.updateMatrix();
          upper.setMatrixAt(idx, dummy.matrix);

          dummy.position.set(tree.x, 1.66 * s, tree.z);
          dummy.scale.set(s * 0.68 * nextSnow, s * 0.78 * nextSnow, s * 0.68 * nextSnow);
          dummy.rotation.set(0, tree.rotationY + 0.4, amplitude * 1.15);
          dummy.updateMatrix();
          snow.setMatrixAt(idx, dummy.matrix);
        }
      }

      if (dirty) {
        lower.instanceMatrix.needsUpdate = true;
        upper.instanceMatrix.needsUpdate = true;
        snow.instanceMatrix.needsUpdate = true;
      }
    }

    // Update pooled falling snow-shed clumps
    const shed = snowShedRef.current;
    if (shed) {
      const pool = shedPoolRef.current;
      let anyUpdated = false;
      for (let i = 0; i < pool.length; i += 1) {
        const p = pool[i];
        if (p.active) {
          anyUpdated = true;
          p.vy -= 3.2 * clampedDelta;
          p.x += p.vx * clampedDelta;
          p.y += p.vy * clampedDelta;
          p.z += p.vz * clampedDelta;
          if (p.y <= 0.04) {
            p.active = false;
            dummy.scale.setScalar(0);
          } else {
            dummy.position.set(p.x, p.y, p.z);
            dummy.scale.setScalar(p.scale);
          }
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          shed.setMatrixAt(i, dummy.matrix);
        } else {
          dummy.scale.setScalar(0);
          dummy.updateMatrix();
          shed.setMatrixAt(i, dummy.matrix);
        }
      }
      if (anyUpdated) {
        shed.instanceMatrix.needsUpdate = true;
      }
    }
  });

  return (
    <group>
      {/* Interactive Central Village Pine */}
      <CentralTree
        chimeCount={treeChimeCount}
        onChime={onTreeChime}
        palette={palette}
        pineTemplate={pineTemplate}
        position={[-3.35, 0, -0.8]}
        reducedMotion={reducedMotion}
      />

      {/* Normalized GLB pines anchoring the foreground clusters */}
      {pineTemplate
        ? foregroundGlbPines.map((tree) => (
            <GlbPineAccent
              key={`${String(tree.x)}-${String(tree.z)}`}
              position={[tree.x, 0, tree.z]}
              scale={tree.scale * 0.62}
              template={pineTemplate}
            />
          ))
        : null}

      {/* Instanced multi-tier conifers (clickable per instance for tree shake + snow shed) */}
      {instancedEvergreens.length > 0 ? (
        <>
          <instancedMesh args={[undefined, undefined, instancedEvergreens.length]} ref={trunkRef}>
            <cylinderGeometry args={[0.07, 0.11, 0.48, 6]} />
            <meshStandardMaterial color={palette.woodHex} roughness={0.9} />
          </instancedMesh>
          <instancedMesh
            args={[undefined, undefined, instancedEvergreens.length]}
            onClick={(e) => {
              if (typeof e.instanceId === 'number') {
                e.stopPropagation();
                triggerInstanceShake(e.instanceId, true);
              }
            }}
            onPointerOut={() => {
              document.body.style.cursor = 'auto';
            }}
            onPointerOver={(e) => {
              if (onTreeChime) {
                e.stopPropagation();
                document.body.style.cursor = 'pointer';
              }
            }}
            ref={lowerCanopyRef}
          >
            <coneGeometry args={[0.58, 1.25, 7]} />
            <meshStandardMaterial color="#ffffff" roughness={0.88} />
          </instancedMesh>
          <instancedMesh
            args={[undefined, undefined, instancedEvergreens.length]}
            onClick={(e) => {
              if (typeof e.instanceId === 'number') {
                e.stopPropagation();
                triggerInstanceShake(e.instanceId, true);
              }
            }}
            ref={upperCanopyRef}
          >
            <coneGeometry args={[0.46, 1.05, 7]} />
            <meshStandardMaterial color="#ffffff" roughness={0.88} />
          </instancedMesh>
          <instancedMesh
            args={[undefined, undefined, instancedEvergreens.length]}
            ref={snowMantleRef}
          >
            <coneGeometry args={[0.38, 0.65, 7]} />
            <meshStandardMaterial
              color={palette.snowHex}
              emissive={palette.snowEmissiveHex}
              emissiveIntensity={0.2}
              roughness={0.92}
            />
          </instancedMesh>
          <instancedMesh args={[undefined, undefined, SHED_PARTICLE_COUNT]} ref={snowShedRef}>
            <sphereGeometry args={[1, 5, 5]} />
            <meshBasicMaterial color={palette.snowHex} opacity={0.9} transparent />
          </instancedMesh>
        </>
      ) : null}

      {/* Instanced bare winter trees */}
      {barePlacements.length > 0 ? (
        <>
          <instancedMesh args={[undefined, undefined, barePlacements.length]} ref={bareTrunkRef}>
            <cylinderGeometry args={[0.04, 0.08, 1.44, 6]} />
            <meshStandardMaterial color={palette.woodHex} roughness={0.92} />
          </instancedMesh>
          <instancedMesh
            args={[undefined, undefined, barePlacements.length]}
            ref={bareLeftBranchRef}
          >
            <cylinderGeometry args={[0.02, 0.035, 0.68, 5]} />
            <meshStandardMaterial color={palette.woodHex} roughness={0.92} />
          </instancedMesh>
          <instancedMesh
            args={[undefined, undefined, barePlacements.length]}
            ref={bareRightBranchRef}
          >
            <cylinderGeometry args={[0.02, 0.035, 0.62, 5]} />
            <meshStandardMaterial color={palette.woodHex} roughness={0.92} />
          </instancedMesh>
        </>
      ) : null}
    </group>
  );
}
