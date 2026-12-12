import { type RefObject, useEffect, useMemo, useState } from 'react';
import type { GroundPuffRequest, ScrollChoreographyState } from '../interactions';
import { useOptionalGlbScene } from './glbAssets';
import { createProceduralWorldTextures } from './proceduralTextures';
import { getScenePalette, type ScenePalette } from './scenePalette';
import { SnowSystem } from './SnowSystem';
import {
  AFrameChalet,
  BackgroundGlbCottage,
  HeroDeliveryHouse,
  LongPorchCabin,
  TwoStoreyDormerHouse,
  VillageChapel,
  VillageClockTower,
} from './VillageHouses';
import { createSharedHouseMaterials } from './villageLayout';
import { VillageTrees } from './VillageTrees';
import type { WorldSceneMode } from './VillageStaticFallback';

interface VillageEnvironmentProps {
  mode: WorldSceneMode;
  isMobile: boolean;
  isPaused: boolean;
  reducedMotion?: boolean;
  effectsEnabled?: boolean;
  scrollRef?: RefObject<ScrollChoreographyState>;
  warmedLanterns?: readonly string[];
  heroWindowsLit?: boolean;
  chimneyPuffToken?: number;
  skyStarToken?: number;
  groundPuff?: GroundPuffRequest;
  treeChimeCount?: number;
  onToggleLantern?: (lanternId: string) => void;
  onToggleWindows?: () => void;
  onChimneyPuff?: () => void;
  onSkyStar?: () => void;
  onGroundSnowPuff?: (x: number, z: number) => void;
  onTreeChime?: () => void;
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

/**
 * Composes the night village ground/hills, Hero Delivery Cottage, four varied
 * architectural silhouettes on a background arc, normalized GLB cottages,
 * interactive lanterns, and multi-size instanced evergreen + bare trees.
 */
export function VillageEnvironment({
  mode,
  isMobile,
  isPaused,
  reducedMotion = false,
  effectsEnabled = true,
  scrollRef,
  warmedLanterns = [],
  heroWindowsLit = false,
  chimneyPuffToken = 0,
  skyStarToken = 0,
  groundPuff,
  treeChimeCount = 0,
  onToggleLantern,
  onToggleWindows,
  onChimneyPuff,
  onSkyStar,
  onGroundSnowPuff,
  onTreeChime,
}: VillageEnvironmentProps) {
  const palette = useMemo(() => getScenePalette(), []);
  const proceduralTextures = useMemo(() => createProceduralWorldTextures(), []);
  const houseMaterials = useMemo(
    () => createSharedHouseMaterials(palette, proceduralTextures),
    [palette, proceduralTextures],
  );

  useEffect(() => {
    const mats = [
      houseMaterials.plaster,
      houseMaterials.forestWall,
      houseMaterials.wood,
      houseMaterials.cranberryRoof,
      houseMaterials.forestRoof,
      houseMaterials.snow,
      houseMaterials.warmWindow,
      houseMaterials.stone,
      houseMaterials.gold,
    ];
    const texList = [
      proceduralTextures.woodBump,
      proceduralTextures.roofRoughness,
      proceduralTextures.plasterBump,
    ];
    return () => {
      for (const material of mats) {
        material.dispose();
      }
      for (const tex of texList) {
        tex?.dispose();
      }
    };
  }, [houseMaterials, proceduralTextures]);
  const cottageTemplate = useOptionalGlbScene('christmas_cottage.glb');
  const pineTemplate = useOptionalGlbScene('snow_covered_pine.glb');

  return (
    <group>
      <SnowSystem
        effectsEnabled={effectsEnabled}
        groundPuff={groundPuff}
        isMobile={isMobile}
        isPaused={isPaused}
        onGroundSnowPuff={onGroundSnowPuff}
        onSkyStar={onSkyStar}
        reducedMotion={reducedMotion}
        skyStarToken={skyStarToken}
      />

      {/* Foreground Hero Delivery House */}
      <HeroDeliveryHouse
        chimneyPuffToken={chimneyPuffToken}
        effectsEnabled={effectsEnabled}
        heroWindowsLit={heroWindowsLit}
        isPaused={isPaused}
        lanternWarmthCount={warmedLanterns.length}
        materials={houseMaterials}
        mode={mode}
        onChimneyPuff={onChimneyPuff}
        onToggleWindows={onToggleWindows}
        palette={palette}
        reducedMotion={reducedMotion}
        scrollRef={scrollRef}
      />

      {/* Loose scenic arc of four varied village shapes + normalized GLB cottages */}
      <TwoStoreyDormerHouse
        materials={houseMaterials}
        position={[-5.6, 0, -3.5]}
        rotationY={0.44}
      />
      <BackgroundGlbCottage
        glbTemplate={cottageTemplate}
        materials={houseMaterials}
        position={[-3.0, 0, -4.9]}
        rotationY={0.24}
      />
      <LongPorchCabin materials={houseMaterials} position={[3.3, 0, -4.8]} rotationY={-0.28} />
      {mode === 'waiting' ? (
        <VillageClockTower materials={houseMaterials} position={[5.6, 0, -3.2]} />
      ) : (
        <VillageChapel materials={houseMaterials} position={[5.8, 0, -3.3]} rotationY={-0.46} />
      )}
      {!isMobile && (
        <AFrameChalet materials={houseMaterials} position={[5.9, 0, -6.0]} rotationY={-0.36} />
      )}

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

      <VillageTrees
        effectsEnabled={effectsEnabled}
        isMobile={isMobile}
        onTreeChime={onTreeChime}
        palette={palette}
        pineTemplate={pineTemplate}
        reducedMotion={reducedMotion}
        treeChimeCount={treeChimeCount}
      />
    </group>
  );
}
