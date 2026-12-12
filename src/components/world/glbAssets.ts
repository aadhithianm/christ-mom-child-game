import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export type GlbAssetName =
  | 'christmas_cottage.glb'
  | 'reindeer.glb'
  | 'santa_claus.glb'
  | 'santa_sleigh.glb'
  | 'snow_covered_pine.glb';

const assetCache = new Map<GlbAssetName, Promise<THREE.Group | null>>();
let sharedLoader: GLTFLoader | null = null;

function resolveModelUrl(filename: GlbAssetName): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}model/${filename}`;
}

function getLoader(): GLTFLoader {
  if (!sharedLoader) {
    sharedLoader = new GLTFLoader();
  }
  return sharedLoader;
}

/**
 * Phase 0 inspection showed all five trimesh-generated GLBs use Z-up axes.
 * Rotate once (-PI/2 on X) and rest bounding-box base at Y = 0 so every
 * asset shares Y-up, metric scale, and +X forward for sleigh/reindeer.
 */
function normalizeLoadedGlbRoot(rawScene: THREE.Group): THREE.Group {
  const pivot = new THREE.Group();
  rawScene.rotation.x = -Math.PI / 2;
  rawScene.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(rawScene);
  if (!box.isEmpty()) {
    const centerX = (box.min.x + box.max.x) * 0.5;
    const centerZ = (box.min.z + box.max.z) * 0.5;
    rawScene.position.set(-centerX, -box.min.y, -centerZ);
  }

  pivot.add(rawScene);
  return pivot;
}

/**
 * Lazily loads a starter GLB model once and caches the normalized scene root.
 * Returns null cleanly if fetch/WebGL/parsing fails (e.g. JSDOM or offline fallback).
 */
export function loadOptionalGlbScene(filename: GlbAssetName): Promise<THREE.Group | null> {
  if (typeof window === 'undefined' || typeof fetch !== 'function') {
    return Promise.resolve(null);
  }

  const existing = assetCache.get(filename);
  if (existing) {
    return existing;
  }

  const url = resolveModelUrl(filename);
  const promise = new Promise<THREE.Group | null>((resolve) => {
    try {
      getLoader().load(
        url,
        (gltf) => {
          resolve(normalizeLoadedGlbRoot(gltf.scene));
        },
        undefined,
        () => {
          resolve(null);
        },
      );
    } catch {
      resolve(null);
    }
  });

  assetCache.set(filename, promise);
  return promise;
}

/**
 * Returns a fresh cloned scene instance of an optional normalized GLB model once
 * loaded, or null while loading / on fallback.
 */
export function useOptionalGlbScene(filename: GlbAssetName): THREE.Group | null {
  const [template, setTemplate] = useState<THREE.Group | null>(null);

  useEffect(() => {
    let active = true;
    void loadOptionalGlbScene(filename).then((loaded) => {
      if (active && loaded) {
        setTemplate(loaded);
      }
    });
    return () => {
      active = false;
    };
  }, [filename]);

  return useMemo(() => (template ? template.clone(true) : null), [template]);
}
