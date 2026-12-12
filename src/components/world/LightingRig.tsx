import { useMemo } from 'react';

export interface LightingRigProps {
  lanternWarmthCount?: number;
}

/**
 * Strictly budgeted 3-light winter atmosphere + moon disc:
 * - Cool winter twilight hemisphere fill
 * - Crisp moonlight key directional light
 * - Warm golden village point light boosted by user lantern interactions
 */
export function LightingRig({ lanternWarmthCount = 0 }: LightingRigProps) {
  const warmIntensity = useMemo(() => 2.5 + lanternWarmthCount * 0.95, [lanternWarmthCount]);

  return (
    <>
      <hemisphereLight args={['#b8cfc0', '#09251d', 0.88]} />
      <directionalLight color="#f8f2e7" intensity={1.15} position={[6, 9, 7]} />
      <pointLight
        color="#d6ad60"
        distance={14}
        intensity={warmIntensity}
        position={[0, 2.35, 0.7]}
      />

      {/* Subtle moon disc high in winter sky */}
      <mesh position={[7.8, 7.6, -15.5]}>
        <circleGeometry args={[1.15, 24]} />
        <meshBasicMaterial color="#f8f2e7" opacity={0.86} transparent />
      </mesh>
    </>
  );
}
