import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';

export interface EnvelopeSceneProps {
  visible?: boolean;
  isPaused: boolean;
}

/**
 * Restrained 3D wax-sealed Christmas dispatch envelope floating gently above the
 * village square when waiting/invitation storytelling focuses on the secret message.
 */
export function EnvelopeScene({ visible = true, isPaused }: EnvelopeSceneProps) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const group = groupRef.current;
    if (!group || !visible || isPaused) {
      return;
    }

    const t = clock.elapsedTime;
    group.position.y = 1.65 + Math.sin(t * 1.4) * 0.09;
    group.rotation.y = Math.sin(t * 0.7) * 0.22;
  });

  if (!visible) {
    return null;
  }

  return (
    <group position={[0.7, 1.65, 1.55]} ref={groupRef}>
      <mesh>
        <boxGeometry args={[0.38, 0.25, 0.035]} />
        <meshStandardMaterial color="#f8f2e7" roughness={0.48} />
      </mesh>
      <mesh position={[0, 0, 0.022]}>
        <cylinderGeometry args={[0.05, 0.05, 0.018, 12]} />
        <meshStandardMaterial color="#8d2638" roughness={0.42} />
      </mesh>
    </group>
  );
}
