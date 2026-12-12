import * as THREE from 'three';

export interface ProceduralWorldTextures {
  woodBump: THREE.CanvasTexture | null;
  roofRoughness: THREE.CanvasTexture | null;
  plasterBump: THREE.CanvasTexture | null;
}

function makeNoiseCanvasTexture(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, s: number) => void,
  repeatX: number,
  repeatY: number,
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return null;
  }
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates lightweight tileable procedural textures once (timber grain,
 * shingle roughness bands, cottage plaster micro-grain) with zero external assets.
 */
export function createProceduralWorldTextures(): ProceduralWorldTextures {
  const woodBump = makeNoiseCanvasTexture(
    64,
    (ctx, s) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 4) {
        const shade = 112 + Math.round(Math.sin(y * 0.7) * 20);
        ctx.fillStyle = `rgb(${String(shade)},${String(shade)},${String(shade)})`;
        ctx.fillRect(0, y, s, 2);
      }
    },
    2,
    2,
  );

  const roofRoughness = makeNoiseCanvasTexture(
    64,
    (ctx, s) => {
      ctx.fillStyle = '#c8c8c8';
      ctx.fillRect(0, 0, s, s);
      for (let row = 0; row < s; row += 8) {
        ctx.fillStyle = row % 16 === 0 ? '#a8a8a8' : '#dcdcdc';
        ctx.fillRect(0, row, s, 6);
        for (let col = (row % 16) / 2; col < s; col += 12) {
          ctx.fillStyle = '#909090';
          ctx.fillRect(col, row, 1, 6);
        }
      }
    },
    4,
    4,
  );

  const plasterBump = makeNoiseCanvasTexture(
    64,
    (ctx, s) => {
      ctx.fillStyle = '#848484';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 160; i += 1) {
        const x = Math.abs(Math.sin(i * 19.3) * s) % s;
        const y = Math.abs(Math.cos(i * 41.7) * s) % s;
        const v = i % 2 === 0 ? 146 : 114;
        ctx.fillStyle = `rgb(${String(v)},${String(v)},${String(v)})`;
        ctx.fillRect(Math.floor(x), Math.floor(y), 2, 2);
      }
    },
    3,
    3,
  );

  return { woodBump, roofRoughness, plasterBump };
}
