import { useFrame } from '@react-three/fiber';
import { type RefObject, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { ScrollChoreographyState } from '../interactions';
import { getRadialGlowTexture } from './radialGlowTexture';
import type { ScenePalette } from './scenePalette';
import { computeWindowWarmth } from './scrollTimeline';
import type { SharedHouseMaterials } from './villageLayout';
import type { WorldSceneMode } from './VillageStaticFallback';

/**
 * Code-built Hero Delivery Cottage centered at [0, 0, 0]:
 * starts dark under snowy moonlight and transitions window glass & doorstep
 * lantern warmth deterministically from 0.68 -> 0.80 as Santa delivers the gift.
 */
export function HeroDeliveryHouse({
  mode,
  palette,
  materials,
  scrollRef,
  lanternWarmthCount,
  heroWindowsLit = false,
  chimneyPuffToken = 0,
  onToggleWindows,
  onChimneyPuff,
  reducedMotion = false,
  effectsEnabled = true,
  isPaused = false,
}: {
  mode: WorldSceneMode;
  palette: ScenePalette;
  materials: SharedHouseMaterials;
  scrollRef?: RefObject<ScrollChoreographyState>;
  lanternWarmthCount: number;
  heroWindowsLit?: boolean;
  chimneyPuffToken?: number;
  onToggleWindows?: () => void;
  onChimneyPuff?: () => void;
  reducedMotion?: boolean;
  effectsEnabled?: boolean;
  isPaused?: boolean;
}) {
  const leftWindowMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const rightWindowMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const transomMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const silhouetteRef = useRef<THREE.Mesh>(null);
  const doorstepGlowRef = useRef<THREE.SpriteMaterial>(null);
  const leftSpillMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const rightSpillMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const smoke1Ref = useRef<THREE.Sprite>(null);
  const smoke2Ref = useRef<THREE.Sprite>(null);
  const emberPuffRef = useRef<THREE.Sprite>(null);
  const lastChimneyTokenRef = useRef(chimneyPuffToken);
  const chimneyBurstUntilRef = useRef(0);

  const offColor = useMemo(() => new THREE.Color(palette.windowOffHex), [palette.windowOffHex]);
  const onColor = useMemo(() => new THREE.Color(palette.windowOnHex), [palette.windowOnHex]);
  const workingColor = useMemo(() => new THREE.Color(), []);
  const glowMap = useMemo(() => getRadialGlowTexture(), []);

  useEffect(() => {
    if (chimneyPuffToken > lastChimneyTokenRef.current) {
      lastChimneyTokenRef.current = chimneyPuffToken;
      chimneyBurstUntilRef.current = performance.now() + 1150;
    }
  }, [chimneyPuffToken]);

  useFrame((state) => {
    const baseWarmth =
      mode === 'waiting'
        ? 0.8
        : scrollRef
          ? computeWindowWarmth(scrollRef.current.smoothedProgress)
          : 0;
    const manualWarmth = heroWindowsLit ? 0.9 : 0;
    const totalWarmth = Math.min(
      1.2,
      Math.max(baseWarmth, manualWarmth) + lanternWarmthCount * 0.12,
    );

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

    if (silhouetteRef.current) {
      const showWave = heroWindowsLit && !reducedMotion && !isPaused;
      silhouetteRef.current.visible = showWave;
      if (showWave) {
        silhouetteRef.current.rotation.z = Math.sin(state.clock.elapsedTime * 5.2) * 0.18;
      }
    }

    if (doorstepGlowRef.current) {
      doorstepGlowRef.current.opacity = totalWarmth * 0.45;
    }

    const spillAlpha = Math.min(0.32, totalWarmth * 0.28);
    if (leftSpillMatRef.current) {
      leftSpillMatRef.current.opacity = spillAlpha;
    }
    if (rightSpillMatRef.current) {
      rightSpillMatRef.current.opacity = spillAlpha;
    }

    // Gentle rising chimney smoke wisps + triggered ember puff
    const smokeActive = !reducedMotion && effectsEnabled && !isPaused;
    const elapsed = state.clock.elapsedTime;
    [smoke1Ref.current, smoke2Ref.current].forEach((puff, idx) => {
      if (!puff) return;
      puff.visible = smokeActive;
      if (smokeActive) {
        const phase = (elapsed * 0.28 + idx * 0.5) % 1;
        puff.position.set(0.68 + Math.sin(elapsed * 0.9 + idx) * 0.08, 2.55 + phase * 1.1, -0.22);
        const puffScale = 0.28 + phase * 0.48;
        puff.scale.set(puffScale, puffScale, 1);
        puff.material.opacity = (1 - phase) * 0.32;
      }
    });

    if (emberPuffRef.current) {
      const remaining = chimneyBurstUntilRef.current - performance.now();
      const activeBurst = smokeActive && remaining > 0;
      emberPuffRef.current.visible = activeBurst;
      if (activeBurst) {
        const progress = 1 - remaining / 1150;
        emberPuffRef.current.position.set(0.68, 2.55 + progress * 1.45, -0.22);
        const s = 0.35 + progress * 0.65;
        emberPuffRef.current.scale.set(s, s, 1);
        emberPuffRef.current.material.opacity = (1 - progress) * 0.72;
      }
    }
  });

  return (
    <group position={[0, 0, 0]}>
      <mesh castShadow material={materials.forestWall} position={[0, 0.1, 0]} receiveShadow>
        <boxGeometry args={[2.55, 0.2, 1.95]} />
      </mesh>
      <mesh castShadow material={materials.plaster} position={[0, 0.86, 0]} receiveShadow>
        <boxGeometry args={[2.35, 1.32, 1.78]} />
      </mesh>

      {/* Pitched cranberry roof + snow cap */}
      <mesh
        castShadow
        material={materials.cranberryRoof}
        position={[0, 1.95, 0]}
        rotation={[0, Math.PI / 4, 0]}
        scale={[1.28, 1, 1.05]}
      >
        <coneGeometry args={[1.5, 1.0, 4]} />
      </mesh>
      <mesh
        castShadow
        material={materials.snow}
        position={[0, 2.02, 0]}
        rotation={[0, Math.PI / 4, 0]}
        scale={[1.22, 0.94, 1.0]}
      >
        <coneGeometry args={[1.42, 0.92, 4]} />
      </mesh>

      {/* Subtle frosted roof-eave icicles along front overhang */}
      {[-0.95, -0.45, 0.15, 0.72].map((ix) => (
        <mesh
          key={ix}
          material={materials.snow}
          position={[ix, 1.46, 0.96]}
          rotation={[Math.PI, 0, 0]}
        >
          <coneGeometry args={[0.032, 0.14, 5]} />
        </mesh>
      ))}

      {/* Brick chimney + snow cap */}
      <mesh material={materials.cranberryRoof} position={[0.68, 2.02, -0.22]}>
        <boxGeometry args={[0.3, 0.82, 0.3]} />
      </mesh>
      <mesh material={materials.snow} position={[0.68, 2.45, -0.22]}>
        <boxGeometry args={[0.36, 0.08, 0.36]} />
      </mesh>

      {/* Snow-trimmed doorstep landing pad + stone step */}
      <mesh material={materials.snow} position={[0, 0.06, 1.34]} receiveShadow>
        <boxGeometry args={[1.08, 0.12, 0.68]} />
      </mesh>
      <mesh material={materials.stone} position={[0, 0.03, 1.72]} receiveShadow>
        <boxGeometry args={[0.88, 0.06, 0.24]} />
      </mesh>

      {/* Invisible chimney interactive hit proxy */}
      <mesh
        onClick={(e) => {
          if (onChimneyPuff) {
            e.stopPropagation();
            onChimneyPuff();
          }
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
        onPointerOver={(e) => {
          if (onChimneyPuff) {
            e.stopPropagation();
            document.body.style.cursor = 'pointer';
          }
        }}
        position={[0.68, 2.25, -0.22]}
      >
        <boxGeometry args={[0.62, 0.95, 0.62]} />
        <meshBasicMaterial colorWrite={false} depthWrite={false} opacity={0} transparent />
      </mesh>

      {/* Rising chimney smoke wisps & interactive ember puff */}
      <sprite
        position={[0.68, 2.65, -0.22]}
        ref={emberPuffRef}
        scale={[0.45, 0.45, 1]}
        visible={false}
      >
        <spriteMaterial
          blending={THREE.AdditiveBlending}
          color={palette.warmGlowHex}
          depthWrite={false}
          map={glowMap}
          opacity={0}
          transparent
        />
      </sprite>
      <sprite position={[0.68, 2.65, -0.22]} ref={smoke1Ref} scale={[0.35, 0.35, 1]}>
        <spriteMaterial
          color={palette.ivoryHex}
          depthWrite={false}
          map={glowMap}
          opacity={0.22}
          transparent
        />
      </sprite>
      <sprite position={[0.68, 3.1, -0.22]} ref={smoke2Ref} scale={[0.45, 0.45, 1]}>
        <spriteMaterial
          color={palette.ivoryHex}
          depthWrite={false}
          map={glowMap}
          opacity={0.14}
          transparent
        />
      </sprite>

      {/* Front wood door, festive wreath, and transom light */}
      <mesh material={materials.wood} position={[0, 0.56, 0.9]}>
        <boxGeometry args={[0.48, 0.88, 0.06]} />
      </mesh>
      <mesh material={materials.forestWall} position={[0, 0.72, 0.94]}>
        <torusGeometry args={[0.13, 0.03, 8, 18]} />
      </mesh>
      <mesh material={materials.cranberryRoof} position={[0, 0.6, 0.94]}>
        <sphereGeometry args={[0.03, 8, 8]} />
      </mesh>
      <mesh position={[0, 1.12, 0.9]}>
        <planeGeometry args={[0.36, 0.14]} />
        <meshStandardMaterial color={palette.windowOffHex} ref={transomMatRef} />
      </mesh>

      {/* Left & right mullioned cottage windows */}
      {[-0.68, 0.68].map((xOffset, idx) => (
        <group key={xOffset} position={[xOffset, 0.78, 0.9]}>
          <mesh material={materials.wood} position={[0, 0, -0.01]}>
            <boxGeometry args={[0.52, 0.52, 0.04]} />
          </mesh>
          <mesh position={[0, 0, 0.015]}>
            <planeGeometry args={[0.4, 0.4]} />
            <meshStandardMaterial
              color={palette.windowOffHex}
              ref={idx === 0 ? leftWindowMatRef : rightWindowMatRef}
            />
          </mesh>
          <mesh material={materials.wood} position={[0, 0, 0.025]}>
            <boxGeometry args={[0.03, 0.42, 0.02]} />
          </mesh>
          <mesh material={materials.wood} position={[0, 0, 0.025]}>
            <boxGeometry args={[0.42, 0.03, 0.02]} />
          </mesh>
        </group>
      ))}

      {/* Invisible interactive window hit proxy */}
      <mesh
        onClick={(e) => {
          if (onToggleWindows) {
            e.stopPropagation();
            onToggleWindows();
          }
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
        onPointerOver={(e) => {
          if (onToggleWindows) {
            e.stopPropagation();
            document.body.style.cursor = 'pointer';
          }
        }}
        position={[0, 0.82, 0.98]}
      >
        <boxGeometry args={[2.0, 0.7, 0.25]} />
        <meshBasicMaterial colorWrite={false} depthWrite={false} opacity={0} transparent />
      </mesh>

      {/* Brief silhouette waving in right cottage window when lit */}
      <mesh position={[0.68, 0.72, 0.922]} ref={silhouetteRef} visible={false}>
        <capsuleGeometry args={[0.045, 0.14, 4, 6]} />
        <meshBasicMaterial color={palette.deepForestHex} opacity={0.72} transparent />
      </mesh>

      {/* Warm golden snow-spill shafts from left & right cottage windows */}
      {[-0.68, 0.68].map((wx, idx) => (
        <mesh
          key={`spill-${String(wx)}`}
          position={[wx, 0.025, 1.52]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[1.15, 1.35]} />
          <meshBasicMaterial
            blending={THREE.AdditiveBlending}
            color={palette.warmGlowHex}
            depthWrite={false}
            map={glowMap}
            opacity={0}
            ref={idx === 0 ? leftSpillMatRef : rightSpillMatRef}
            transparent
          />
        </mesh>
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

export function BackgroundGlbCottage({
  position,
  rotationY = 0,
  materials,
  glbTemplate,
}: {
  position: [number, number, number];
  rotationY?: number;
  materials: SharedHouseMaterials;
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
    <group position={position} rotation={[0, rotationY, 0]} scale={[0.82, 0.82, 0.82]}>
      <mesh material={materials.forestWall} position={[0, 0.55, 0]}>
        <boxGeometry args={[1.6, 1.1, 1.3]} />
      </mesh>
      <mesh
        material={materials.cranberryRoof}
        position={[0, 1.45, 0]}
        rotation={[0, Math.PI / 4, 0]}
      >
        <coneGeometry args={[1.28, 0.85, 4]} />
      </mesh>
      <mesh material={materials.snow} position={[0, 1.52, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[1.18, 0.78, 4]} />
      </mesh>
      <mesh material={materials.warmWindow} position={[-0.38, 0.62, 0.66]}>
        <planeGeometry args={[0.32, 0.34]} />
      </mesh>
      <mesh material={materials.warmWindow} position={[0.38, 0.62, 0.66]}>
        <planeGeometry args={[0.32, 0.34]} />
      </mesh>
    </group>
  );
}

/** Variant 1: Two-storey alpine townhouse with gable roof dormer and tall chimney */
export function TwoStoreyDormerHouse({
  position,
  rotationY = 0,
  materials,
}: {
  position: [number, number, number];
  rotationY?: number;
  materials: SharedHouseMaterials;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh material={materials.stone} position={[0, 0.08, 0]}>
        <boxGeometry args={[1.95, 0.16, 1.6]} />
      </mesh>
      <mesh material={materials.plaster} position={[0, 0.98, 0]}>
        <boxGeometry args={[1.8, 1.65, 1.45]} />
      </mesh>
      <mesh
        material={materials.forestRoof}
        position={[0, 2.2, 0]}
        rotation={[0, Math.PI / 4, 0]}
        scale={[1.2, 1, 1]}
      >
        <coneGeometry args={[1.28, 0.95, 4]} />
      </mesh>
      <mesh
        material={materials.snow}
        position={[0, 2.26, 0]}
        rotation={[0, Math.PI / 4, 0]}
        scale={[1.14, 0.94, 0.95]}
      >
        <coneGeometry args={[1.2, 0.88, 4]} />
      </mesh>
      {/* Roof dormer */}
      <mesh material={materials.plaster} position={[0, 2.02, 0.56]}>
        <boxGeometry args={[0.48, 0.42, 0.42]} />
      </mesh>
      <mesh material={materials.snow} position={[0, 2.3, 0.56]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[0.36, 0.24, 4]} />
      </mesh>
      <mesh material={materials.warmWindow} position={[0, 2.02, 0.78]}>
        <planeGeometry args={[0.26, 0.24]} />
      </mesh>
      {/* Tall chimney */}
      <mesh material={materials.cranberryRoof} position={[-0.56, 2.35, -0.25]}>
        <boxGeometry args={[0.24, 0.75, 0.24]} />
      </mesh>
      {/* Lower & upper windows */}
      {[-0.48, 0.48].map((wx) => (
        <group key={wx}>
          <mesh material={materials.warmWindow} position={[wx, 1.32, 0.74]}>
            <planeGeometry args={[0.28, 0.34]} />
          </mesh>
          <mesh material={materials.warmWindow} position={[wx, 0.58, 0.74]}>
            <planeGeometry args={[0.28, 0.34]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Variant 2: Long timber cabin with deep snow-topped front porch */
export function LongPorchCabin({
  position,
  rotationY = 0,
  materials,
}: {
  position: [number, number, number];
  rotationY?: number;
  materials: SharedHouseMaterials;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh material={materials.wood} position={[0, 0.52, 0]}>
        <boxGeometry args={[2.45, 0.96, 1.25]} />
      </mesh>
      <mesh
        material={materials.cranberryRoof}
        position={[0, 1.28, 0.08]}
        rotation={[0, Math.PI / 4, 0]}
        scale={[1.55, 0.72, 1.1]}
      >
        <coneGeometry args={[1.3, 0.85, 4]} />
      </mesh>
      <mesh
        material={materials.snow}
        position={[0, 1.34, 0.08]}
        rotation={[0, Math.PI / 4, 0]}
        scale={[1.48, 0.68, 1.05]}
      >
        <coneGeometry args={[1.24, 0.8, 4]} />
      </mesh>
      {/* Front porch deck and timber posts */}
      <mesh material={materials.snow} position={[0, 0.06, 0.86]}>
        <boxGeometry args={[2.3, 0.12, 0.52]} />
      </mesh>
      {[-0.95, 0.95].map((px) => (
        <mesh key={px} material={materials.wood} position={[px, 0.52, 1.05]}>
          <boxGeometry args={[0.08, 0.84, 0.08]} />
        </mesh>
      ))}
      <mesh material={materials.wood} position={[0, 0.44, 0.64]}>
        <boxGeometry args={[0.38, 0.72, 0.05]} />
      </mesh>
      {[-0.72, 0.72].map((wx) => (
        <mesh key={wx} material={materials.warmWindow} position={[wx, 0.56, 0.64]}>
          <planeGeometry args={[0.36, 0.32]} />
        </mesh>
      ))}
    </group>
  );
}

/** Variant 3: Small winter chapel with steep sanctuary roof and bell spire */
export function VillageChapel({
  position,
  rotationY = 0,
  materials,
}: {
  position: [number, number, number];
  rotationY?: number;
  materials: SharedHouseMaterials;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh material={materials.plaster} position={[0, 0.72, 0]}>
        <boxGeometry args={[1.45, 1.44, 1.9]} />
      </mesh>
      <mesh
        material={materials.forestRoof}
        position={[0, 1.88, 0]}
        rotation={[0, Math.PI / 4, 0]}
        scale={[0.92, 1.15, 1.25]}
      >
        <coneGeometry args={[1.25, 0.95, 4]} />
      </mesh>
      <mesh
        material={materials.snow}
        position={[0, 1.94, 0]}
        rotation={[0, Math.PI / 4, 0]}
        scale={[0.88, 1.1, 1.2]}
      >
        <coneGeometry args={[1.18, 0.9, 4]} />
      </mesh>
      {/* Bell tower */}
      <mesh material={materials.plaster} position={[0, 2.25, 0.56]}>
        <boxGeometry args={[0.52, 0.95, 0.52]} />
      </mesh>
      <mesh
        material={materials.cranberryRoof}
        position={[0, 3.05, 0.56]}
        rotation={[0, Math.PI / 4, 0]}
      >
        <coneGeometry args={[0.42, 0.75, 4]} />
      </mesh>
      <mesh material={materials.gold} position={[0, 2.38, 0.56]}>
        <cylinderGeometry args={[0.08, 0.12, 0.16, 10]} />
      </mesh>
      {/* Double door and stained-glass lancet windows */}
      <mesh material={materials.wood} position={[0, 0.45, 0.96]}>
        <boxGeometry args={[0.42, 0.82, 0.05]} />
      </mesh>
      {[-0.45, 0.45].map((wx) => (
        <mesh key={wx} material={materials.warmWindow} position={[wx, 0.92, 0.96]}>
          <planeGeometry args={[0.2, 0.56]} />
        </mesh>
      ))}
    </group>
  );
}

/** Variant 4: Steep A-frame chalet tucked among the pines */
export function AFrameChalet({
  position,
  rotationY = 0,
  materials,
}: {
  position: [number, number, number];
  rotationY?: number;
  materials: SharedHouseMaterials;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh material={materials.stone} position={[0, 0.08, 0]}>
        <boxGeometry args={[1.7, 0.16, 1.75]} />
      </mesh>
      <mesh
        material={materials.cranberryRoof}
        position={[0, 1.05, 0]}
        rotation={[0, Math.PI / 4, 0]}
        scale={[1.05, 1.4, 1.1]}
      >
        <coneGeometry args={[1.3, 1.4, 4]} />
      </mesh>
      <mesh
        material={materials.snow}
        position={[0, 1.12, 0]}
        rotation={[0, Math.PI / 4, 0]}
        scale={[0.98, 1.35, 1.05]}
      >
        <coneGeometry args={[1.24, 1.34, 4]} />
      </mesh>
      {/* Gable timber face and triangular loft + lower windows */}
      <mesh material={materials.wood} position={[0, 0.65, 0.72]}>
        <boxGeometry args={[0.98, 1.02, 0.18]} />
      </mesh>
      <mesh material={materials.warmWindow} position={[0, 0.92, 0.83]}>
        <planeGeometry args={[0.44, 0.34]} />
      </mesh>
      <mesh material={materials.warmWindow} position={[-0.24, 0.42, 0.83]}>
        <planeGeometry args={[0.24, 0.32]} />
      </mesh>
      <mesh material={materials.warmWindow} position={[0.24, 0.42, 0.83]}>
        <planeGeometry args={[0.24, 0.32]} />
      </mesh>
    </group>
  );
}

export function VillageClockTower({
  position,
  materials,
}: {
  position: [number, number, number];
  materials: SharedHouseMaterials;
}) {
  return (
    <group position={position}>
      <mesh material={materials.forestWall} position={[0, 1.25, 0]}>
        <boxGeometry args={[0.95, 2.5, 0.95]} />
      </mesh>
      <mesh
        material={materials.cranberryRoof}
        position={[0, 2.95, 0]}
        rotation={[0, Math.PI / 4, 0]}
      >
        <coneGeometry args={[0.8, 1.05, 4]} />
      </mesh>
      <mesh material={materials.warmWindow} position={[0, 1.85, 0.49]}>
        <circleGeometry args={[0.28, 20]} />
      </mesh>
    </group>
  );
}
