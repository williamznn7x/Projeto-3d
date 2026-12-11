import type { Project, Vec2 } from '../types';
import { dist, sub, len, add, mul } from './vec';

export const snapValue = (v: number, step: number) => Math.round(v / step) * step;

export function snapToGrid(p: Vec2, step: number): Vec2 {
  return { x: snapValue(p.x, step), y: snapValue(p.y, step) };
}

/** Ajusta o ângulo do vetor start→p para múltiplos de 45° se estiver dentro da tolerância. */
export function snapAngle(start: Vec2, p: Vec2, toleranceDeg = 6): { point: Vec2; snapped: boolean } {
  const d = sub(p, start);
  const l = len(d);
  if (l < 1e-6) return { point: p, snapped: false };
  const ang = Math.atan2(d.y, d.x);
  const step = Math.PI / 4;
  const target = Math.round(ang / step) * step;
  if (Math.abs(ang - target) <= (toleranceDeg * Math.PI) / 180) {
    return { point: add(start, mul({ x: Math.cos(target), y: Math.sin(target) }, l)), snapped: true };
  }
  return { point: p, snapped: false };
}

export function findNodeNear(p: Project, pt: Vec2, radius: number, exclude?: string): string | null {
  let best: string | null = null, bestD = radius;
  for (const n of Object.values(p.nodes)) {
    if (n.id === exclude) continue;
    const d = dist(n, pt);
    if (d <= bestD) { bestD = d; best = n.id; }
  }
  return best;
}
