import * as THREE from 'three';

export interface ScenePalette {
  deepForestHex: string;
  forestHex: string;
  goldHex: string;
  ivoryHex: string;
  cranberryHex: string;
  mutedSageHex: string;
  skyTopHex: string;
  snowHex: string;
  snowEmissiveHex: string;
  windowOffHex: string;
  windowOnHex: string;
  warmGlowHex: string;
  plasterHex: string;
  woodHex: string;
  forestRoofHex: string;
}

const DEFAULT_TOKENS = {
  deepForest: '#09251d',
  forest: '#12372a',
  gold: '#d6ad60',
  ivory: '#f8f2e7',
  cranberry: '#8d2638',
  mutedSage: '#9da99f',
};

let cachedPalette: ScenePalette | null = null;

function readCssToken(styles: CSSStyleDeclaration | null, name: string, fallback: string): string {
  const value = styles?.getPropertyValue(name).trim();
  return value && value.length > 0 ? value : fallback;
}

/**
 * Reads repository CSS tokens once so Three.js scene materials and HTML story
 * chrome share one coherent forest, gold, ivory, and cranberry palette.
 */
export function getScenePalette(): ScenePalette {
  if (cachedPalette) {
    return cachedPalette;
  }

  const styles =
    typeof window !== 'undefined' && typeof document !== 'undefined'
      ? window.getComputedStyle(document.documentElement)
      : null;

  const deepForestHex = readCssToken(styles, '--color-deep-forest', DEFAULT_TOKENS.deepForest);
  const forestHex = readCssToken(styles, '--color-forest', DEFAULT_TOKENS.forest);
  const goldHex = readCssToken(styles, '--color-gold', DEFAULT_TOKENS.gold);
  const ivoryHex = readCssToken(styles, '--color-ivory', DEFAULT_TOKENS.ivory);
  const cranberryHex = readCssToken(styles, '--color-cranberry', DEFAULT_TOKENS.cranberry);
  const mutedSageHex = readCssToken(styles, '--color-muted-sage', DEFAULT_TOKENS.mutedSage);

  const deepColor = new THREE.Color(deepForestHex);
  const sageColor = new THREE.Color(mutedSageHex);
  const ivoryColor = new THREE.Color(ivoryHex);
  const goldColor = new THREE.Color(goldHex);
  const forestColor = new THREE.Color(forestHex);

  // Subtle ivory-cool snow tint and forest twilight highlights derived from tokens
  const snowColor = ivoryColor.clone().lerp(sageColor, 0.14);
  const windowOff = deepColor.clone().lerp(forestColor, 0.45);
  const warmGlow = goldColor.clone().lerp(ivoryColor, 0.28);
  const plaster = ivoryColor.clone().lerp(sageColor, 0.24);
  const forestRoof = forestColor.clone().lerp(sageColor, 0.12);

  cachedPalette = {
    deepForestHex,
    forestHex,
    goldHex,
    ivoryHex,
    cranberryHex,
    mutedSageHex,
    skyTopHex: `#${deepColor.clone().lerp(forestColor, 0.35).getHexString()}`,
    snowHex: `#${snowColor.getHexString()}`,
    snowEmissiveHex: deepForestHex,
    windowOffHex: `#${windowOff.getHexString()}`,
    windowOnHex: goldHex,
    warmGlowHex: `#${warmGlow.getHexString()}`,
    plasterHex: `#${plaster.getHexString()}`,
    woodHex: '#3f281c',
    forestRoofHex: `#${forestRoof.getHexString()}`,
  };

  return cachedPalette;
}
