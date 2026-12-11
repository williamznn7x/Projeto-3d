import type { Furniture, Vec2 } from '../types';
import { add, rotate, rad, sub, dot, perp, norm, cross, len } from './vec';

export function furnitureCorners(f: Pick<Furniture, 'x' | 'y' | 'w' | 'd' | 'rotation'>): Vec2[] {
  const hw = f.w / 2, hd = f.d / 2;
  const r = rad(f.rotation);
  return [
    { x: -hw, y: -hd }, { x: hw, y: -hd }, { x: hw, y: hd }, { x: -hw, y: hd },
  ].map((p) => add(rotate(p, r), { x: f.x, y: f.y }));
}

function project(poly: Vec2[], axis: Vec2) {
  let min = Infinity, max = -Infinity;
  for (const p of poly) {
    const d = dot(p, axis);
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return [min, max] as const;
}

/** SAT entre dois polígonos convexos. tolerance > 0 exige sobreposição mínima. */
export function convexOverlap(a: Vec2[], b: Vec2[], tolerance = 0.005) {
  for (const poly of [a, b]) {
    for (let i = 0; i < poly.length; i++) {
      const e = sub(poly[(i + 1) % poly.length], poly[i]);
      if (len(e) < 1e-9) continue;
      const axis = norm(perp(e));
      const [a0, a1] = project(a, axis);
      const [b0, b1] = project(b, axis);
      if (a1 - tolerance <= b0 || b1 - tolerance <= a0) return false;
    }
  }
  return true;
}

/** Interseção raio–segmento: retorna distância ao longo do raio ou null. */
export function raySegment(origin: Vec2, dir: Vec2, a: Vec2, b: Vec2): number | null {
  const e = sub(b, a);
  const den = cross(dir, e);
  if (Math.abs(den) < 1e-12) return null;
  const ao = sub(a, origin);
  const t = cross(ao, e) / den;
  const u = cross(ao, dir) / den;
  if (t >= 0 && u >= 0 && u <= 1) return t;
  return null;
}
