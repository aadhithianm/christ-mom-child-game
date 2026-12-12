import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { getScenePalette } from './scenePalette';

export interface SnowSystemProps {
  isMobile: boolean;
  isPaused: boolean;
  effectsEnabled?: boolean;
  reducedMotion?: boolean;
}

interface SnowParticle {
  x: number;
  y: number;
  z: number;
  speed: number;
  driftPhase: number;
  scale: number;
}

interface GroundGlint {
  x: number;
  z: number;
  phase: number;
  baseScale: number;
}

function createSnowParticles(count: number): SnowParticle[] {
  const particles: SnowParticle[] = [];
  for (let index = 0; index < count; index += 1) {
    const seedA = Math.sin(index * 12.9898) * 43758.5453;
    const seedB = Math.sin((index + 17) * 78.233) * 24634.6345;
    const seedC = Math.sin((index + 43) * 39.425) * 19283.7192;
    const fracA = seedA - Math.floor(seedA);
    const fracB = seedB - Math.floor(seedB);
    const fracC = seedC - Math.floor(seedC);

    // Banded depth tiers (near / mid / far) for natural winter parallax depth
    const tier = index % 3;
    const scale = tier === 0 ? 0.052 + fracC * 0.018 : tier === 1 ? 0.032 + fracC * 0.012 : 0.019;
    const speed = tier === 0 ? 0.48 + fracA * 0.25 : tier === 1 ? 0.65 + fracA * 0.35 : 0.85;

    particles.push({
      x: (fracA - 0.5) * 22,
      y: fracB * 9.5 + 0.4,
      z: tier === 0 ? 2.5 + fracC * 4.5 : (fracC - 0.5) * 18 - 2.0,
      speed,
      driftPhase: fracB * Math.PI * 2,
      scale,
    });
  }
  return particles;
}

function createGroundGlints(count: number): GroundGlint[] {
  const glints: GroundGlint[] = [];
  for (let i = 0; i < count; i += 1) {
    const a = Math.sin((i + 3) * 31.7) * 18231.1;
    const b = Math.cos((i + 9) * 53.3) * 27183.7;
    const fa = a - Math.floor(a);
    const fb = b - Math.floor(b);
    glints.push({
      x: (fa - 0.5) * 16,
      z: (fb - 0.4) * 12,
      phase: fa * Math.PI * 2,
      baseScale: 0.025 + fb * 0.022,
    });
  }
  return glints;
}

function NightStarfield({ count, starColor }: { count: number; starColor: string }) {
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
      <pointsMaterial color={starColor} opacity={0.88} size={0.14} sizeAttenuation transparent />
    </points>
  );
}

/**
 * Owns the snowy village valley, layered distant forest hills, starfield,
 * twinkling ground snow glints, and multi-depth instanced snowfall.
 */
export function SnowSystem({
  isMobile,
  isPaused,
  effectsEnabled = true,
  reducedMotion = false,
}: SnowSystemProps) {
  const palette = useMemo(() => getScenePalette(), []);
  const snowRef = useRef<THREE.InstancedMesh>(null);
  const glintRef = useRef<THREE.InstancedMesh>(null);
  const snowCount = isMobile ? 42 : 96;
  const glintCount = isMobile ? 20 : 48;
  const snowParticles = useMemo(() => createSnowParticles(snowCount), [snowCount]);
  const glints = useMemo(() => createGroundGlints(glintCount), [glintCount]);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    const snow = snowRef.current;
    if (snow) {
      snowParticles.forEach((flake, idx) => {
        dummy.position.set(flake.x, flake.y, flake.z);
        dummy.scale.setScalar(flake.scale);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        snow.setMatrixAt(idx, dummy.matrix);
      });
      snow.instanceMatrix.needsUpdate = true;
    }

    const glint = glintRef.current;
    if (glint) {
      glints.forEach((g, idx) => {
        dummy.position.set(g.x, 0.02, g.z);
        dummy.scale.setScalar(g.baseScale);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        glint.setMatrixAt(idx, dummy.matrix);
      });
      glint.instanceMatrix.needsUpdate = true;
    }
  }, [snowParticles, glints, dummy]);

  useFrame((state, delta) => {
    if (isPaused || !effectsEnabled || reducedMotion) {
      return;
    }

    const clampedDelta = Math.min(delta, 0.05);
    const elapsed = state.clock.elapsedTime;

    const snow = snowRef.current;
    if (snow) {
      for (let idx = 0; idx < snowParticles.length; idx += 1) {
        const flake = snowParticles[idx];
        flake.y -= flake.speed * clampedDelta;
        if (flake.y < 0.05) {
          flake.y = 9.6;
        }

        const driftX = Math.sin(elapsed * 0.65 + flake.driftPhase) * 0.24;
        dummy.position.set(flake.x + driftX, flake.y, flake.z);
        dummy.scale.setScalar(flake.scale);
        dummy.updateMatrix();
        snow.setMatrixAt(idx, dummy.matrix);
      }
      snow.instanceMatrix.needsUpdate = true;
    }

    const glint = glintRef.current;
    if (glint) {
      for (let idx = 0; idx < glints.length; idx += 1) {
        const g = glints[idx];
        const pulse = Math.max(0, Math.sin(elapsed * 1.9 + g.phase));
        const s = g.baseScale * (pulse * pulse);
        dummy.position.set(g.x, 0.02, g.z);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        glint.setMatrixAt(idx, dummy.matrix);
      }
      glint.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      <NightStarfield count={isMobile ? 90 : 180} starColor={palette.ivoryHex} />

      {/* Snowy village valley plane receiving subtle moonlit hero shadows on desktop */}
      <mesh position={[0, 0, -1]} receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[42, 36]} />
        <meshStandardMaterial
          color={palette.snowHex}
          emissive={palette.snowEmissiveHex}
          emissiveIntensity={0.28}
          roughness={0.9}
        />
      </mesh>

      {/* Multi-depth rolling winter hills separated naturally by atmospheric fog */}
      <mesh position={[-7.6, -0.5, -11.5]} scale={[2.2, 0.85, 1.3]}>
        <sphereGeometry args={[3.4, 16, 12]} />
        <meshStandardMaterial color={palette.forestHex} roughness={0.95} />
      </mesh>
      <mesh position={[7.4, -0.6, -12]} scale={[2.3, 0.82, 1.3]}>
        <sphereGeometry args={[3.5, 16, 12]} />
        <meshStandardMaterial color={palette.deepForestHex} roughness={0.95} />
      </mesh>
      <mesh position={[0, -1.0, -14.5]} scale={[3.6, 0.72, 1.4]}>
        <sphereGeometry args={[3.2, 16, 12]} />
        <meshStandardMaterial color={palette.forestRoofHex} roughness={0.96} />
      </mesh>
      <mesh position={[-11.5, -1.2, -19.5]} scale={[3.8, 1.15, 1.6]}>
        <sphereGeometry args={[3.6, 14, 10]} />
        <meshStandardMaterial color={palette.deepForestHex} roughness={0.97} />
      </mesh>
      <mesh position={[12.0, -1.1, -20.0]} scale={[4.0, 1.1, 1.6]}>
        <sphereGeometry args={[3.5, 14, 10]} />
        <meshStandardMaterial color={palette.forestHex} roughness={0.97} />
      </mesh>

      {/* Cobble path leading to hero cottage doorstep */}
      <mesh position={[0, 0.015, 2.3]} receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.15, 2.4]} />
        <meshStandardMaterial color={palette.mutedSageHex} roughness={0.95} />
      </mesh>

      {/* Pooled crystalline snow-ground glints & multi-depth snowfall */}
      {!reducedMotion ? (
        <>
          <instancedMesh args={[undefined, undefined, glintCount]} ref={glintRef}>
            <octahedronGeometry args={[1, 0]} />
            <meshBasicMaterial color={palette.ivoryHex} opacity={0.75} transparent />
          </instancedMesh>
          <instancedMesh args={[undefined, undefined, snowCount]} ref={snowRef}>
            <sphereGeometry args={[1, 5, 5]} />
            <meshBasicMaterial color={palette.ivoryHex} opacity={0.78} transparent />
          </instancedMesh>
        </>
      ) : null}
    </group>
  );
}
