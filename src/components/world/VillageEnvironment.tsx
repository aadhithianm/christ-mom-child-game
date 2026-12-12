import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useOptionalGlbScene } from './glbAssets';
import type { WorldSceneMode } from './VillageStaticFallback';

interface VillageEnvironmentProps {
  mode: WorldSceneMode;
  isMobile: boolean;
  isPaused: boolean;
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

interface SnowParticle {
  x: number;
  y: number;
  z: number;
  speed: number;
  driftPhase: number;
  scale: number;
}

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

function createSnowParticles(count: number): SnowParticle[] {
  const particles: SnowParticle[] = [];
  for (let index = 0; index < count; index += 1) {
    const seedA = Math.sin(index * 12.9898) * 43758.5453;
    const seedB = Math.sin((index + 17) * 78.233) * 24634.6345;
    const seedC = Math.sin((index + 43) * 39.425) * 19283.7192;
    const fracA = seedA - Math.floor(seedA);
    const fracB = seedB - Math.floor(seedB);
    const fracC = seedC - Math.floor(seedC);

    particles.push({
      x: (fracA - 0.5) * 18,
      y: fracB * 9 + 0.4,
      z: (fracC - 0.5) * 14 - 1.5,
      speed: 0.55 + fracA * 0.55,
      driftPhase: fracB * Math.PI * 2,
      scale: 0.032 + fracC * 0.025,
    });
  }
  return particles;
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

function Cottage({
  position,
  rotationY = 0,
  roofColor = '#8d2638',
  glbTemplate,
}: {
  position: [number, number, number];
  rotationY?: number;
  roofColor?: string;
  glbTemplate: THREE.Group | null;
}) {
  const cloned = useMemo(() => (glbTemplate ? glbTemplate.clone(true) : null), [glbTemplate]);

  if (cloned) {
    return (
      <group position={position} rotation={[0, rotationY, 0]} scale={[0.78, 0.78, 0.78]}>
        <primitive object={cloned} />
      </group>
    );
  }

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 0.55, 0]}>
        <boxGeometry args={[1.6, 1.1, 1.3]} />
        <meshStandardMaterial color="#184234" roughness={0.85} />
      </mesh>
      <mesh position={[0, 1.45, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[1.28, 0.85, 4]} />
        <meshStandardMaterial color={roofColor} roughness={0.75} />
      </mesh>
      <mesh position={[0, 1.52, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[1.18, 0.78, 4]} />
        <meshStandardMaterial color="#f8f2e7" roughness={0.92} />
      </mesh>
      <mesh position={[0.42, 1.58, -0.25]}>
        <boxGeometry args={[0.22, 0.5, 0.22]} />
        <meshStandardMaterial color="#4b2e26" roughness={0.9} />
      </mesh>
      <mesh position={[-0.38, 0.62, 0.66]}>
        <planeGeometry args={[0.32, 0.34]} />
        <meshStandardMaterial color="#f8f2e7" emissive="#d6ad60" emissiveIntensity={1.2} />
      </mesh>
      <mesh position={[0.38, 0.62, 0.66]}>
        <planeGeometry args={[0.32, 0.34]} />
        <meshStandardMaterial color="#f8f2e7" emissive="#d6ad60" emissiveIntensity={1.2} />
      </mesh>
      <mesh position={[0, 0.34, 0.66]}>
        <planeGeometry args={[0.28, 0.62]} />
        <meshStandardMaterial color="#6b1b29" roughness={0.7} />
      </mesh>
    </group>
  );
}

function LanternPost({
  id,
  position,
  warmed = false,
  interactive = false,
  onToggle,
}: {
  id?: string;
  position: [number, number, number];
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
        <meshStandardMaterial color="#2a241d" metalness={0.3} roughness={0.6} />
      </mesh>
      <mesh position={[0, 1.15, 0]}>
        <boxGeometry args={[0.16, 0.2, 0.16]} />
        <meshStandardMaterial
          color="#f8f2e7"
          emissive={warmed ? '#f3ca78' : '#d6ad60'}
          emissiveIntensity={warmed ? 2.5 : hovered ? 1.9 : 1.45}
        />
      </mesh>
      <mesh position={[0, 1.29, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[0.14, 0.1, 4]} />
        <meshStandardMaterial color="#2a241d" roughness={0.7} />
      </mesh>
    </group>
  );
}

function CentralTree({
  position,
  pineTemplate,
  chimeCount = 0,
  onChime,
}: {
  position: [number, number, number];
  pineTemplate: THREE.Group | null;
  chimeCount?: number;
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
    if (!group) {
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
        <group scale={[1.22, 1.22, 1.22]}>
          <primitive object={cloned} />
        </group>
      ) : (
        <>
          <mesh position={[0, 0.3, 0]}>
            <cylinderGeometry args={[0.14, 0.18, 0.6, 8]} />
            <meshStandardMaterial color="#4b2e26" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.95, 0]}>
            <coneGeometry args={[0.92, 1.1, 9]} />
            <meshStandardMaterial color="#12372a" roughness={0.85} />
          </mesh>
          <mesh position={[0, 1.58, 0]}>
            <coneGeometry args={[0.7, 0.95, 9]} />
            <meshStandardMaterial color="#164435" roughness={0.85} />
          </mesh>
          <mesh position={[0, 2.15, 0]}>
            <coneGeometry args={[0.45, 0.8, 9]} />
            <meshStandardMaterial color="#1b5140" roughness={0.85} />
          </mesh>
          <mesh position={[0, 2.66, 0]}>
            <octahedronGeometry args={[0.14, 0]} />
            <meshStandardMaterial color="#f8f2e7" emissive="#d6ad60" emissiveIntensity={1.6} />
          </mesh>
        </>
      )}
    </group>
  );
}

function VillageClockTower({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 1.25, 0]}>
        <boxGeometry args={[0.95, 2.5, 0.95]} />
        <meshStandardMaterial color="#164032" roughness={0.85} />
      </mesh>
      <mesh position={[0, 2.95, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[0.8, 1.05, 4]} />
        <meshStandardMaterial color="#8d2638" roughness={0.75} />
      </mesh>
      <mesh position={[0, 1.85, 0.49]}>
        <circleGeometry args={[0.28, 20]} />
        <meshStandardMaterial color="#f8f2e7" emissive="#d6ad60" emissiveIntensity={0.85} />
      </mesh>
    </group>
  );
}

function NightStarfield({ count }: { count: number }) {
  const starGeometry = useMemo(() => {
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    for (let idx = 0; idx < count; idx += 1) {
      const s1 = Math.sin((idx + 1) * 19.31) * 41231.17;
      const s2 = Math.sin((idx + 11) * 73.19) * 18423.43;
      const s3 = Math.sin((idx + 29) * 41.87) * 29713.61;
      const u = s1 - Math.floor(s1);
      const v = s2 - Math.floor(s2);
      const w = s3 - Math.floor(s3);
      const theta = u * Math.PI * 2;
      const phi = Math.acos(0.15 + v * 0.82);
      const radius = 17 + w * 7;
      positions[idx * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[idx * 3 + 1] = radius * Math.cos(phi) + 1.5;
      positions[idx * 3 + 2] = -Math.abs(radius * Math.sin(phi) * Math.sin(theta)) - 3;
    }
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geometry;
  }, [count]);

  useEffect(() => {
    return () => {
      starGeometry.dispose();
    };
  }, [starGeometry]);

  return (
    <points geometry={starGeometry}>
      <pointsMaterial color="#f8f2e7" opacity={0.84} size={0.14} sizeAttenuation transparent />
    </points>
  );
}

export function VillageEnvironment({
  mode,
  isMobile,
  isPaused,
  warmedLanterns = [],
  treeChimeCount = 0,
  onToggleLantern,
  onTreeChime,
}: VillageEnvironmentProps) {
  const cottageTemplate = useOptionalGlbScene('christmas_cottage.glb');
  const pineTemplate = useOptionalGlbScene('snow_covered_pine.glb');
  const treeCanopyRef = useRef<THREE.InstancedMesh>(null);
  const treeTrunkRef = useRef<THREE.InstancedMesh>(null);
  const snowRef = useRef<THREE.InstancedMesh>(null);

  const trees = isMobile ? MOBILE_TREES : DESKTOP_TREES;
  const foregroundGlbPines = useMemo(
    () => (pineTemplate ? trees.slice(0, isMobile ? 3 : 6) : []),
    [pineTemplate, trees, isMobile],
  );
  const instancedBackdropTrees = useMemo(
    () => (pineTemplate ? trees.slice(isMobile ? 3 : 6) : trees),
    [pineTemplate, trees, isMobile],
  );

  const snowCount = isMobile ? 36 : 80;
  const snowParticles = useMemo(() => createSnowParticles(snowCount), [snowCount]);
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

  useEffect(() => {
    const snow = snowRef.current;
    if (!snow) {
      return;
    }

    snowParticles.forEach((flake, idx) => {
      dummy.position.set(flake.x, flake.y, flake.z);
      dummy.scale.setScalar(flake.scale);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      snow.setMatrixAt(idx, dummy.matrix);
    });

    snow.instanceMatrix.needsUpdate = true;
  }, [snowParticles, dummy]);

  useFrame((state, delta) => {
    if (isPaused) {
      return;
    }

    const snow = snowRef.current;
    if (!snow) {
      return;
    }

    const clampedDelta = Math.min(delta, 0.05);
    const elapsed = state.clock.elapsedTime;

    for (let idx = 0; idx < snowParticles.length; idx += 1) {
      const flake = snowParticles[idx];
      flake.y -= flake.speed * clampedDelta;
      if (flake.y < 0.05) {
        flake.y = 9.2;
      }

      const driftX = Math.sin(elapsed * 0.65 + flake.driftPhase) * 0.22;
      dummy.position.set(flake.x + driftX, flake.y, flake.z);
      dummy.scale.setScalar(flake.scale);
      dummy.updateMatrix();
      snow.setMatrixAt(idx, dummy.matrix);
    }

    snow.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      <NightStarfield count={isMobile ? 90 : 180} />

      {/* Snowy ground plane */}
      <mesh position={[0, 0, -1]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[32, 26]} />
        <meshStandardMaterial color="#e8e2d5" roughness={0.94} />
      </mesh>

      {/* Distant winter hills */}
      <mesh position={[-6.5, -0.5, -10.5]} scale={[1.8, 0.85, 1.2]}>
        <sphereGeometry args={[3.4, 16, 12]} />
        <meshStandardMaterial color="#12372a" roughness={0.95} />
      </mesh>
      <mesh position={[6.2, -0.6, -11]} scale={[2.0, 0.8, 1.2]}>
        <sphereGeometry args={[3.5, 16, 12]} />
        <meshStandardMaterial color="#0e2c22" roughness={0.95} />
      </mesh>

      {/* Subtle village snow pathway */}
      <mesh position={[0, 0.015, 0.4]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.9, 1.45, 24]} />
        <meshStandardMaterial color="#c9c2b4" roughness={0.95} />
      </mesh>

      {/* Cottages */}
      <Cottage glbTemplate={cottageTemplate} position={[-2.4, 0, -1.3]} rotationY={0.28} />
      {mode === 'waiting' ? (
        <VillageClockTower position={[2.25, 0, -1.7]} />
      ) : (
        <Cottage
          glbTemplate={cottageTemplate}
          position={[2.35, 0, -1.55]}
          roofColor="#1f4e3d"
          rotationY={-0.32}
        />
      )}

      {/* Interactive Central Village Christmas Tree */}
      <CentralTree
        chimeCount={treeChimeCount}
        onChime={onTreeChime}
        pineTemplate={pineTemplate}
        position={[0, 0, -1.45]}
      />

      {/* Interactive Pathway Lanterns */}
      <LanternPost
        id="west"
        interactive={Boolean(onToggleLantern)}
        onToggle={onToggleLantern}
        position={[-1.45, 0, 1.3]}
        warmed={warmedLanterns.includes('west')}
      />
      <LanternPost
        id="east"
        interactive={Boolean(onToggleLantern)}
        onToggle={onToggleLantern}
        position={[1.45, 0, 1.3]}
        warmed={warmedLanterns.includes('east')}
      />
      {!isMobile && (
        <>
          <LanternPost position={[-3.3, 0, 0.35]} />
          <LanternPost position={[3.3, 0, 0.35]} />
        </>
      )}

      {/* Cloned GLB pines for midground detail when loaded */}
      {pineTemplate
        ? foregroundGlbPines.map((tree) => (
            <GlbPineAccent
              key={`${String(tree.x)}-${String(tree.z)}`}
              position={[tree.x, 0, tree.z]}
              scale={tree.scale * 0.72}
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
            <meshStandardMaterial color="#4b2e26" roughness={0.9} />
          </instancedMesh>
          <instancedMesh
            args={[undefined, undefined, instancedBackdropTrees.length]}
            ref={treeCanopyRef}
          >
            <coneGeometry args={[0.56, 1.45, 7]} />
            <meshStandardMaterial color="#12372a" roughness={0.88} />
          </instancedMesh>
        </>
      ) : null}

      {/* Instanced snowfall */}
      <instancedMesh args={[undefined, undefined, snowCount]} ref={snowRef}>
        <sphereGeometry args={[1, 6, 6]} />
        <meshBasicMaterial color="#f8f2e7" opacity={0.78} transparent />
      </instancedMesh>
    </group>
  );
}
