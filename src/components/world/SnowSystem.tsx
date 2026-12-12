import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';

export interface SnowSystemProps {
  isMobile: boolean;
  isPaused: boolean;
  effectsEnabled?: boolean;
}

interface SnowParticle {
  x: number;
  y: number;
  z: number;
  speed: number;
  driftPhase: number;
  scale: number;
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

    particles.push({
      x: (fracA - 0.5) * 20,
      y: fracB * 9.5 + 0.4,
      z: (fracC - 0.5) * 16 - 1.5,
      speed: 0.55 + fracA * 0.55,
      driftPhase: fracB * Math.PI * 2,
      scale: 0.032 + fracC * 0.024,
    });
  }
  return particles;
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
      <pointsMaterial color="#f8f2e7" opacity={0.85} size={0.14} sizeAttenuation transparent />
    </points>
  );
}

/**
 * Owns the snowy village ground, distant hills, night starfield,
 * and bounded instanced snowfall.
 */
export function SnowSystem({ isMobile, isPaused, effectsEnabled = true }: SnowSystemProps) {
  const snowRef = useRef<THREE.InstancedMesh>(null);
  const snowCount = isMobile ? 36 : 80;
  const snowParticles = useMemo(() => createSnowParticles(snowCount), [snowCount]);
  const dummy = useMemo(() => new THREE.Object3D(), []);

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
    const snow = snowRef.current;
    if (!snow) {
      return;
    }

    if (isPaused || !effectsEnabled) {
      return;
    }

    const clampedDelta = Math.min(delta, 0.05);
    const elapsed = state.clock.elapsedTime;

    for (let idx = 0; idx < snowParticles.length; idx += 1) {
      const flake = snowParticles[idx];
      flake.y -= flake.speed * clampedDelta;
      if (flake.y < 0.05) {
        flake.y = 9.6;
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

      {/* Snowy village valley plane */}
      <mesh position={[0, 0, -1]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[36, 30]} />
        <meshStandardMaterial color="#e8e2d5" roughness={0.94} />
      </mesh>

      {/* Rolling snowbanks & distant evergreens */}
      <mesh position={[-6.8, -0.45, -10.5]} scale={[2.0, 0.85, 1.3]}>
        <sphereGeometry args={[3.4, 16, 12]} />
        <meshStandardMaterial color="#12372a" roughness={0.95} />
      </mesh>
      <mesh position={[6.5, -0.55, -11.2]} scale={[2.2, 0.82, 1.3]}>
        <sphereGeometry args={[3.5, 16, 12]} />
        <meshStandardMaterial color="#0e2c22" roughness={0.95} />
      </mesh>
      <mesh position={[0, -0.95, -13.5]} scale={[3.4, 0.72, 1.4]}>
        <sphereGeometry args={[3.2, 16, 12]} />
        <meshStandardMaterial color="#164032" roughness={0.96} />
      </mesh>

      {/* Subtle village snow pathway */}
      <mesh position={[0, 0.015, 0.4]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.9, 1.5, 24]} />
        <meshStandardMaterial color="#cfc8b9" roughness={0.95} />
      </mesh>

      {/* Bounded instanced snowfall */}
      <instancedMesh args={[undefined, undefined, snowCount]} ref={snowRef}>
        <sphereGeometry args={[1, 6, 6]} />
        <meshBasicMaterial color="#f8f2e7" opacity={0.78} transparent />
      </instancedMesh>
    </group>
  );
}
