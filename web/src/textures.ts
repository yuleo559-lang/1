import * as THREE from "three";

function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function noise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi);
  const b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1);
  const d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x: number, y: number): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 5; i += 1) {
    value += noise(x * freq, y * freq) * amp;
    amp *= 0.5;
    freq *= 2;
  }
  return value;
}

function makeCanvas(size: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("2D canvas unavailable");
  }
  return { canvas, ctx };
}

function toTexture(canvas: HTMLCanvasElement, anisotropy: number, repeat = 1): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  texture.anisotropy = anisotropy;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function paint(
  size: number,
  shader: (x: number, y: number, u: number, v: number) => [number, number, number],
): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(size);
  const image = ctx.createImageData(size, size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const [r, g, b] = shader(x, y, x / size, y / size);
      const i = (y * size + x) * 4;
      image.data[i] = r;
      image.data[i + 1] = g;
      image.data[i + 2] = b;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

export interface TextureSet {
  concrete: THREE.CanvasTexture;
  metal: THREE.CanvasTexture;
  camo: THREE.CanvasTexture;
  asphalt: THREE.CanvasTexture;
  foliage: THREE.CanvasTexture;
  dirt: THREE.CanvasTexture;
  sandbag: THREE.CanvasTexture;
  wood: THREE.CanvasTexture;
  crate: THREE.CanvasTexture;
}

export function createTextureSet(anisotropy: number): TextureSet {
  const concrete = paint(256, (x, y) => {
    const n = fbm(x * 0.04, y * 0.04);
    const crack = Math.abs(noise(x * 0.08, y * 0.015) - 0.5) < 0.02 ? 28 : 0;
    const v = 118 + n * 46 - crack;
    return [v, v - 2, v - 8];
  });

  const metal = paint(256, (x, y) => {
    const brush = Math.sin(y * 0.7 + fbm(x * 0.02, y * 0.2) * 4) * 10;
    const n = fbm(x * 0.08, y * 0.08) * 18;
    const v = 92 + brush + n;
    return [v, v + 4, v + 8];
  });

  const camo = paint(256, (x, y) => {
    const n = fbm(x * 0.035, y * 0.035);
    const n2 = fbm(x * 0.08 + 20, y * 0.08);
    if (n > 0.62) return [46 + n2 * 20, 58 + n2 * 16, 32];
    if (n > 0.48) return [78 + n2 * 18, 74 + n2 * 10, 42];
    if (n > 0.34) return [58, 70, 38];
    return [36, 42, 28];
  });

  const asphalt = paint(256, (x, y) => {
    const n = fbm(x * 0.12, y * 0.12);
    const pebble = hash2(x, y) > 0.97 ? 40 : 0;
    const v = 38 + n * 22 + pebble;
    return [v, v, v + 2];
  });

  const foliage = paint(256, (x, y) => {
    const n = fbm(x * 0.09, y * 0.09);
    const leaf = noise(x * 0.3, y * 0.3);
    return [28 + n * 20, 62 + n * 50 + leaf * 20, 24 + n * 12];
  });

  const dirt = paint(256, (x, y) => {
    const n = fbm(x * 0.05, y * 0.05);
    return [78 + n * 30, 64 + n * 22, 40 + n * 12];
  });

  const sandbag = paint(256, (x, y) => {
    const weave = ((x >> 2) ^ (y >> 2)) & 1 ? 8 : 0;
    const n = fbm(x * 0.06, y * 0.06) * 20;
    return [132 + n + weave, 118 + n, 78 + n * 0.5];
  });

  const wood = paint(256, (x, y) => {
    const grain = Math.sin(x * 0.15 + fbm(x * 0.02, y * 0.08) * 8) * 16;
    const n = fbm(x * 0.04, y * 0.1) * 18;
    return [112 + grain + n, 78 + grain * 0.5, 42];
  });

  const crate = paint(256, (x, y, u, v) => {
    const plank = Math.floor(v * 6);
    const edge = v * 6 - plank < 0.06 || u < 0.03 || u > 0.97 ? 30 : 0;
    const n = fbm(x * 0.05, y * 0.05) * 16;
    return [96 + n - edge, 78 + n - edge, 42 - edge * 0.4];
  });

  return {
    concrete: toTexture(concrete, anisotropy, 2),
    metal: toTexture(metal, anisotropy, 1),
    camo: toTexture(camo, anisotropy, 2),
    asphalt: toTexture(asphalt, anisotropy, 8),
    foliage: toTexture(foliage, anisotropy, 3),
    dirt: toTexture(dirt, anisotropy, 10),
    sandbag: toTexture(sandbag, anisotropy, 2),
    wood: toTexture(wood, anisotropy, 2),
    crate: toTexture(crate, anisotropy, 1),
  };
}

export function pbr(
  map: THREE.Texture,
  color: number,
  roughness: number,
  metalness: number,
  normalMap?: THREE.Texture,
  armMap?: THREE.Texture,
): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    map,
    color,
    roughness,
    metalness,
  });
  if (normalMap) material.normalMap = normalMap;
  if (armMap) {
    material.roughnessMap = armMap;
    material.metalnessMap = armMap;
    material.aoMap = armMap;
  }
  return material;
}
