import * as THREE from 'three';
import type { ProceduralWorldTextures } from './proceduralTextures';
import type { ScenePalette } from './scenePalette';

export type EvergreenSizeClass = 'tall_spruce' | 'medium_fir' | 'sapling';

export interface EvergreenPlacement {
  x: number;
  z: number;
  scale: number;
  sizeClass: EvergreenSizeClass;
  rotationY: number;
  tintMix: number;
}

export interface BareTreePlacement {
  x: number;
  z: number;
  scale: number;
  rotationY: number;
}

export interface SharedHouseMaterials {
  plaster: THREE.MeshStandardMaterial;
  forestWall: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  cranberryRoof: THREE.MeshStandardMaterial;
  forestRoof: THREE.MeshStandardMaterial;
  snow: THREE.MeshStandardMaterial;
  warmWindow: THREE.MeshStandardMaterial;
  stone: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
}

export function createSharedHouseMaterials(
  palette: ScenePalette,
  textures?: ProceduralWorldTextures,
): SharedHouseMaterials {
  return {
    plaster: new THREE.MeshStandardMaterial({
      color: palette.plasterHex,
      bumpMap: textures?.plasterBump ?? null,
      bumpScale: 0.015,
      roughness: 0.88,
    }),
    forestWall: new THREE.MeshStandardMaterial({
      color: palette.forestHex,
      roughness: 0.88,
    }),
    wood: new THREE.MeshStandardMaterial({
      color: palette.woodHex,
      bumpMap: textures?.woodBump ?? null,
      bumpScale: 0.025,
      roughness: 0.82,
    }),
    cranberryRoof: new THREE.MeshStandardMaterial({
      color: palette.cranberryHex,
      roughnessMap: textures?.roofRoughness ?? null,
      roughness: 0.78,
    }),
    forestRoof: new THREE.MeshStandardMaterial({
      color: palette.forestRoofHex,
      roughnessMap: textures?.roofRoughness ?? null,
      roughness: 0.8,
    }),
    snow: new THREE.MeshStandardMaterial({
      color: palette.snowHex,
      emissive: palette.snowEmissiveHex,
      emissiveIntensity: 0.22,
      roughness: 0.9,
    }),
    warmWindow: new THREE.MeshStandardMaterial({
      color: palette.ivoryHex,
      emissive: palette.goldHex,
      emissiveIntensity: 0.92,
      roughness: 0.4,
    }),
    stone: new THREE.MeshStandardMaterial({
      color: palette.mutedSageHex,
      roughness: 0.94,
    }),
    gold: new THREE.MeshStandardMaterial({
      color: palette.goldHex,
      metalness: 0.35,
      roughness: 0.4,
    }),
  };
}

/**
 * Deterministic multi-size pine layout framing the village arc while keeping
 * the HeroDeliveryHouse doorstep (|x| < 2.5, z > -3.4) completely unobstructed.
 */
export const VILLAGE_EVERGREEN_PLACEMENTS: readonly EvergreenPlacement[] = [
  { x: -7.8, z: -2.4, scale: 1.38, sizeClass: 'tall_spruce', rotationY: 0.3, tintMix: 0.1 },
  { x: -7.2, z: -5.1, scale: 1.44, sizeClass: 'tall_spruce', rotationY: 1.1, tintMix: 0.25 },
  { x: -5.4, z: -6.8, scale: 1.32, sizeClass: 'tall_spruce', rotationY: 2.0, tintMix: 0.15 },
  { x: -5.6, z: -1.4, scale: 0.98, sizeClass: 'medium_fir', rotationY: 0.8, tintMix: 0.35 },
  { x: -4.4, z: -6.4, scale: 1.04, sizeClass: 'medium_fir', rotationY: 1.7, tintMix: 0.45 },
  { x: -2.9, z: -7.4, scale: 1.28, sizeClass: 'tall_spruce', rotationY: 2.6, tintMix: 0.2 },
  { x: -6.4, z: 0.9, scale: 0.64, sizeClass: 'sapling', rotationY: 0.5, tintMix: 0.5 },
  { x: -4.4, z: -1.9, scale: 0.58, sizeClass: 'sapling', rotationY: 1.9, tintMix: 0.6 },
  { x: -0.9, z: -7.6, scale: 1.35, sizeClass: 'tall_spruce', rotationY: 0.4, tintMix: 0.12 },
  { x: 1.1, z: -7.8, scale: 1.12, sizeClass: 'medium_fir', rotationY: 1.5, tintMix: 0.3 },
  { x: 2.4, z: -7.0, scale: 1.4, sizeClass: 'tall_spruce', rotationY: 2.2, tintMix: 0.18 },
  { x: 4.2, z: -7.1, scale: 1.26, sizeClass: 'tall_spruce', rotationY: 0.9, tintMix: 0.22 },
  { x: 5.5, z: -7.8, scale: 0.96, sizeClass: 'medium_fir', rotationY: 1.8, tintMix: 0.4 },
  { x: 7.5, z: -4.4, scale: 1.16, sizeClass: 'medium_fir', rotationY: 2.7, tintMix: 0.28 },
  { x: 7.8, z: -2.1, scale: 1.36, sizeClass: 'tall_spruce', rotationY: 0.6, tintMix: 0.14 },
  { x: 5.9, z: -1.3, scale: 0.92, sizeClass: 'medium_fir', rotationY: 1.3, tintMix: 0.48 },
  { x: 6.5, z: 0.8, scale: 0.62, sizeClass: 'sapling', rotationY: 2.4, tintMix: 0.55 },
  { x: 4.4, z: -2.0, scale: 0.54, sizeClass: 'sapling', rotationY: 0.7, tintMix: 0.65 },
];

export const VILLAGE_BARE_TREE_PLACEMENTS: readonly BareTreePlacement[] = [
  { x: -2.8, z: -1.6, scale: 0.95, rotationY: 0.4 },
  { x: 3.0, z: -1.5, scale: 0.88, rotationY: 1.7 },
  { x: -7.2, z: -0.2, scale: 1.05, rotationY: 2.3 },
  { x: 7.3, z: -0.4, scale: 1.0, rotationY: 0.9 },
];
