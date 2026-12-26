export interface AABB {
  minX: number;
  minY: number;
  minZ: number;
  maxX: number;
  maxY: number;
  maxZ: number;
  vaultable: boolean;
}

export function aabb(
  cx: number,
  cy: number,
  cz: number,
  sx: number,
  sy: number,
  sz: number,
  vaultable = false,
): AABB {
  return {
    minX: cx - sx * 0.5,
    minY: cy - sy * 0.5,
    minZ: cz - sz * 0.5,
    maxX: cx + sx * 0.5,
    maxY: cy + sy * 0.5,
    maxZ: cz + sz * 0.5,
    vaultable,
  };
}

export function overlapsXZ(box: AABB, x: number, z: number, radius: number): boolean {
  const nearestX = Math.max(box.minX, Math.min(x, box.maxX));
  const nearestZ = Math.max(box.minZ, Math.min(z, box.maxZ));
  const dx = x - nearestX;
  const dz = z - nearestZ;
  return dx * dx + dz * dz < radius * radius;
}

export function resolveCapsule(
  boxes: AABB[],
  x: number,
  y: number,
  z: number,
  radius: number,
  height: number,
): { x: number; z: number } {
  let px = x;
  let pz = z;
  const feet = y;
  const head = y + height;

  for (let iter = 0; iter < 4; iter += 1) {
    for (const box of boxes) {
      if (head <= box.minY + 0.02 || feet >= box.maxY - 0.02) {
        continue;
      }
      if (!overlapsXZ(box, px, pz, radius)) {
        continue;
      }
      const nearestX = Math.max(box.minX, Math.min(px, box.maxX));
      const nearestZ = Math.max(box.minZ, Math.min(pz, box.maxZ));
      let dx = px - nearestX;
      let dz = pz - nearestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq > 1e-8) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist + 0.001;
        px += (dx / dist) * push;
        pz += (dz / dist) * push;
      } else {
        const left = px - box.minX;
        const right = box.maxX - px;
        const near = pz - box.minZ;
        const far = box.maxZ - pz;
        const minPen = Math.min(left, right, near, far);
        if (minPen === left) px = box.minX - radius - 0.001;
        else if (minPen === right) px = box.maxX + radius + 0.001;
        else if (minPen === near) pz = box.minZ - radius - 0.001;
        else pz = box.maxZ + radius + 0.001;
      }
    }
  }
  return { x: px, z: pz };
}

export function groundHeight(boxes: AABB[], x: number, z: number, radius: number, currentY: number): number {
  let ground = 0;
  for (const box of boxes) {
    if (!overlapsXZ(box, x, z, radius * 0.85)) {
      continue;
    }
    if (box.maxY <= currentY + 0.45 && box.maxY > ground) {
      ground = box.maxY;
    }
  }
  return ground;
}

export function ceilingHeight(
  boxes: AABB[],
  x: number,
  z: number,
  radius: number,
  feet: number,
  head: number,
): number {
  let ceiling = 100;
  for (const box of boxes) {
    if (!overlapsXZ(box, x, z, radius * 0.7)) {
      continue;
    }
    if (box.minY >= feet + 0.3 && box.minY < ceiling && box.minY < head + 0.8) {
      ceiling = box.minY;
    }
  }
  return ceiling;
}

export function raycastAabb(
  boxes: AABB[],
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  maxDist: number,
): { dist: number; box: AABB } | null {
  let best: { dist: number; box: AABB } | null = null;
  for (const box of boxes) {
    const hit = slab(ox, oy, oz, dx, dy, dz, box, maxDist);
    if (hit !== null && (best === null || hit < best.dist)) {
      best = { dist: hit, box };
    }
  }
  return best;
}

function slab(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  box: AABB,
  maxDist: number,
): number | null {
  let tmin = 0;
  let tmax = maxDist;
  const axes: Array<[number, number, number, number]> = [
    [ox, dx, box.minX, box.maxX],
    [oy, dy, box.minY, box.maxY],
    [oz, dz, box.minZ, box.maxZ],
  ];
  for (const [origin, dir, min, max] of axes) {
    if (Math.abs(dir) < 1e-8) {
      if (origin < min || origin > max) return null;
      continue;
    }
    let t1 = (min - origin) / dir;
    let t2 = (max - origin) / dir;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }
  return tmin >= 0 && tmin <= maxDist ? tmin : null;
}

export function findVaultTarget(
  boxes: AABB[],
  x: number,
  y: number,
  z: number,
  dirX: number,
  dirZ: number,
  radius: number,
): { x: number; y: number; z: number } | null {
  const len = Math.hypot(dirX, dirZ) || 1;
  const nx = dirX / len;
  const nz = dirZ / len;
  const probeX = x + nx * (radius + 0.45);
  const probeZ = z + nz * (radius + 0.45);
  for (const box of boxes) {
    if (!box.vaultable) continue;
    const height = box.maxY - y;
    if (height < 0.35 || height > 1.28) continue;
    if (!overlapsXZ(box, probeX, probeZ, radius + 0.15)) continue;
    const landX = probeX + nx * 1.15;
    const landZ = probeZ + nz * 1.15;
    return { x: landX, y: Math.max(0, groundHeight(boxes, landX, landZ, radius, y + 1.4)), z: landZ };
  }
  return null;
}
