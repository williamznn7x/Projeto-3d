import type { Project, Vec2, Wall, Opening } from '../types';
import { add, sub, mul, norm, perp, len, lineIntersection, dist, dot } from './vec';

export interface WallGeom {
  wall: Wall;
  a: Vec2;
  b: Vec2;
  dir: Vec2; // unitário a→b
  normal: Vec2; // perp(dir) → lado "left"
  length: number;
  /** pontos das faces: left = lado de normal, right = lado oposto */
  leftA: Vec2;
  leftB: Vec2;
  rightA: Vec2;
  rightB: Vec2;
  polygon: Vec2[]; // rightA, rightB, leftB, leftA
}

/** Mapa nó → paredes incidentes */
export function nodeIncidence(p: Project) {
  const map: Record<string, string[]> = {};
  for (const id in p.nodes) map[id] = [];
  for (const w of Object.values(p.walls)) {
    (map[w.a] ||= []).push(w.id);
    (map[w.b] ||= []).push(w.id);
  }
  return map;
}

const MITER_LIMIT = 4; // múltiplos da espessura

/**
 * Calcula os cantos (lado esquerdo e direito) de uma parede em um nó, considerando
 * a direção "saindo" do nó. Usa junção em miter com as paredes vizinhas em ordem angular.
 */
function cornerAt(
  p: Project,
  incidence: Record<string, string[]>,
  nodeId: string,
  wallId: string,
): { left: Vec2; right: Vec2 } {
  const node = p.nodes[nodeId];
  const N = { x: node.x, y: node.y };
  const outs = (incidence[nodeId] || []).map((wid) => {
    const w = p.walls[wid];
    const otherId = w.a === nodeId ? w.b : w.a;
    const o = p.nodes[otherId];
    const d = norm(sub({ x: o.x, y: o.y }, N));
    return { wid, d, t: w.thickness, ang: Math.atan2(d.y, d.x) };
  });
  const me = outs.find((o) => o.wid === wallId)!;
  const squareLeft = add(N, mul(perp(me.d), me.t / 2));
  const squareRight = sub(N, mul(perp(me.d), me.t / 2));
  if (outs.length < 2 || len(me.d) === 0) return { left: squareLeft, right: squareRight };

  outs.sort((x, y) => x.ang - y.ang);
  const i = outs.findIndex((o) => o.wid === wallId);
  const next = outs[(i + 1) % outs.length]; // próxima no sentido de ângulo crescente
  const prev = outs[(i - 1 + outs.length) % outs.length];

  // lado esquerdo de "me" encontra o lado direito de "next"
  let left = lineIntersection(squareLeft, me.d, sub(N, mul(perp(next.d), next.t / 2)), next.d);
  // lado direito de "me" encontra o lado esquerdo de "prev"
  let right = lineIntersection(squareRight, me.d, add(N, mul(perp(prev.d), prev.t / 2)), prev.d);

  const limit = MITER_LIMIT * Math.max(me.t, 0.01);
  if (!left || dist(left, N) > limit || dot(sub(left, N), me.d) < -limit) left = squareLeft;
  if (!right || dist(right, N) > limit || dot(sub(right, N), me.d) < -limit) right = squareRight;
  return { left, right };
}

export function wallGeometry(p: Project, wall: Wall, incidence = nodeIncidence(p)): WallGeom {
  const na = p.nodes[wall.a], nb = p.nodes[wall.b];
  const a = { x: na.x, y: na.y }, b = { x: nb.x, y: nb.y };
  const dir = norm(sub(b, a));
  const normal = perp(dir);
  const ca = cornerAt(p, incidence, wall.a, wall.id);
  const cb = cornerAt(p, incidence, wall.b, wall.id);
  // no nó b a direção "saindo" é -dir, logo esquerda(b) = direita da parede
  const leftA = ca.left, rightA = ca.right;
  const leftB = cb.right, rightB = cb.left;
  return {
    wall, a, b, dir, normal, length: dist(a, b),
    leftA, leftB, rightA, rightB,
    polygon: [rightA, rightB, leftB, leftA],
  };
}

export function allWallGeometry(p: Project) {
  const inc = nodeIncidence(p);
  const out: Record<string, WallGeom> = {};
  for (const w of Object.values(p.walls)) out[w.id] = wallGeometry(p, w, inc);
  return out;
}

export function wallLength(p: Project, wall: Wall) {
  const a = p.nodes[wall.a], b = p.nodes[wall.b];
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/** Retângulo (4 pontos) que a abertura ocupa na parede. */
export function openingRect(g: WallGeom, o: Opening): Vec2[] {
  const c = add(g.a, mul(g.dir, o.offset));
  const hw = o.width / 2, ht = g.wall.thickness / 2 + 0.005;
  const s = mul(g.dir, hw), n = mul(g.normal, ht);
  return [sub(sub(c, s), n), sub(add(c, s), n), add(add(c, s), n), add(sub(c, s), n)];
}

/** Geometria da porta: dobradiça, folha e arco (polígono do setor de giro). */
export function doorSwing(g: WallGeom, o: Opening, segments = 16) {
  const c = add(g.a, mul(g.dir, o.offset));
  const sideSign = o.swingSide === 'left' ? 1 : -1;
  const n = mul(g.normal, sideSign);
  const hingeSign = o.hinge === 'left' ? -1 : 1; // left = lado do nó "a"
  const faceOffset = mul(n, g.wall.thickness / 2);
  const hinge = add(add(c, mul(g.dir, (hingeSign * o.width) / 2)), faceOffset);
  const toOther = mul(g.dir, -hingeSign); // direção da dobradiça para o batente oposto
  const leafEnd = add(hinge, mul(n, o.width));
  const a1 = Math.atan2(n.y, n.x);
  const a2 = Math.atan2(toOther.y, toOther.x);
  let delta = a2 - a1;
  while (delta > Math.PI) delta -= 2 * Math.PI;
  while (delta < -Math.PI) delta += 2 * Math.PI;
  const sector: Vec2[] = [hinge];
  for (let i = 0; i <= segments; i++) {
    const t = a1 + (delta * i) / segments;
    sector.push(add(hinge, { x: Math.cos(t) * o.width, y: Math.sin(t) * o.width }));
  }
  return { hinge, leafEnd, startAngle: a1, endAngle: a1 + delta, anticlockwise: delta < 0, radius: o.width, sector };
}

export function clampOffset(length: number, width: number, offset: number) {
  const min = width / 2 + 0.02;
  const max = length - width / 2 - 0.02;
  if (max < min) return length / 2;
  return Math.max(min, Math.min(max, offset));
}
