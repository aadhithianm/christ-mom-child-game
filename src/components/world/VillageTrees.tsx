import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { ScenePalette } from './scenePalette';
import { VILLAGE_BARE_TREE_PLACEMENTS, VILLAGE_EVERGREEN_PLACEMENTS } from './villageLayout';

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
 * with per-instance color jitter, separate snow mantles, and bare winter trees.
 */
export function VillageTrees({
  isMobile,
  palette,
  pineTemplate,
  treeChimeCount = 0,
  reducedMotion = false,
  onTreeChime,
}: {
  isMobile: boolean;
  palette: ScenePalette;
  pineTemplate: THREE.Group | null;
  treeChimeCount?: number;
  reducedMotion?: boolean;
  onTreeChime?: () => void;
}) {
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const lowerCanopyRef = useRef<THREE.InstancedMesh>(null);
  const upperCanopyRef = useRef<THREE.InstancedMesh>(null);
  const snowMantleRef = useRef<THREE.InstancedMesh>(null);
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

  const dummy = useMemo(() => new THREE.Object3D(), []);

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

      {/* Instanced multi-tier conifers (tall spruce, medium fir, saplings) */}
      {instancedEvergreens.length > 0 ? (
        <>
          <instancedMesh args={[undefined, undefined, instancedEvergreens.length]} ref={trunkRef}>
            <cylinderGeometry args={[0.07, 0.11, 0.48, 6]} />
            <meshStandardMaterial color={palette.woodHex} roughness={0.9} />
          </instancedMesh>
          <instancedMesh
            args={[undefined, undefined, instancedEvergreens.length]}
            ref={lowerCanopyRef}
          >
            <coneGeometry args={[0.58, 1.25, 7]} />
            <meshStandardMaterial color="#ffffff" roughness={0.88} />
          </instancedMesh>
          <instancedMesh
            args={[undefined, undefined, instancedEvergreens.length]}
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
