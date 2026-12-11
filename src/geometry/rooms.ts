import type { Project, Room, Vec2 } from '../types';
import { signedArea, perimeter, centroid, sub, norm, perp, mul, add, lineIntersection } from './vec';

export const roomKeyOf = (nodeIds: string[]) => [...new Set(nodeIds)].sort().join('|');

/**
 * Detecta as faces fechadas do grafo planar de paredes (cômodos).
 * Percorre half-edges sempre virando para o vizinho imediatamente anterior
 * (em ordem angular) à aresta de retorno, o que gera ciclos mínimos.
 */
export function detectRooms(p: Project): Room[] {
  const out: Record<string, { to: string; wallId: string; ang: number }[]> = {};
  for (const w of Object.values(p.walls)) {
    const a = p.nodes[w.a], b = p.nodes[w.b];
    if (!a || !b || w.a === w.b) continue;
    (out[w.a] ||= []).push({ to: w.b, wallId: w.id, ang: Math.atan2(b.y - a.y, b.x - a.x) });
    (out[w.b] ||= []).push({ to: w.a, wallId: w.id, ang: Math.atan2(a.y - b.y, a.x - b.x) });
  }
  for (const k in out) out[k].sort((x, y) => x.ang - y.ang);

  const visited = new Set<string>();
  const rooms: Room[] = [];
  const keyOf = (u: string, v: string, wid: string) => `${u}>${v}>${wid}`;

  for (const u in out) {
    for (const e of out[u]) {
      const startKey = keyOf(u, e.to, e.wallId);
      if (visited.has(startKey)) continue;
      const cycle: string[] = [];
      const wallIds: string[] = [];
      let cu = u, ce = e, guard = 0;
      let ok = true;
      while (guard++ < 1000) {
        const k = keyOf(cu, ce.to, ce.wallId);
        if (visited.has(k)) { ok = k === startKey; break; }
        visited.add(k);
        cycle.push(cu);
        wallIds.push(ce.wallId);
        const v = ce.to;
        const list = out[v];
        const back = list.findIndex((x) => x.to === cu && x.wallId === ce.wallId);
        // próxima aresta: a anterior à de retorno na ordem angular
        const nxt = list[(back - 1 + list.length) % list.length];
        cu = v;
        ce = nxt;
      }
      if (!ok || cycle.length < 3) continue;
      const poly = cycle.map((id) => ({ x: p.nodes[id].x, y: p.nodes[id].y }));
      const A = signedArea(poly);
      // Faces limitadas têm área positiva com esta regra de percurso; a externa, negativa.
      if (A < 1e-4) continue;
      const ccwIds = cycle;
      const axisPolygon = poly;
      const innerPolygon = offsetInward(p, axisPolygon, wallIds);
      const area = Math.abs(signedArea(innerPolygon));
      rooms.push({
        key: roomKeyOf(ccwIds),
        nodeIds: ccwIds,
        axisPolygon,
        innerPolygon,
        area,
        perimeter: perimeter(innerPolygon),
        centroid: centroid(innerPolygon),
      });
    }
  }
  return rooms;
}

/**
 * Desloca o polígono (CCW, área positiva) para dentro em metade da espessura de cada parede.
 * wallIds[i] é a parede da aresta poly[i]→poly[i+1].
 */
function offsetInward(p: Project, poly: Vec2[], wallIds: string[]): Vec2[] {
  const n = poly.length;
  const lines = poly.map((a, i) => {
    const b = poly[(i + 1) % n];
    const d = norm(sub(b, a));
    const inward = perp(d); // para polígono CCW (área positiva), o interior fica à esquerda
    const t = p.walls[wallIds[i]]?.thickness ?? 0.15;
    return { p: add(a, mul(inward, t / 2)), d };
  });
  return poly.map((pt, i) => {
    const prev = lines[(i - 1 + n) % n], cur = lines[i];
    return lineIntersection(prev.p, prev.d, cur.p, cur.d) ?? cur.p ?? pt;
  });
}

/** Para cada parede, informa qual lado (left/right) está voltado para o interior de algum cômodo. */
export function wallInteriorSides(p: Project, rooms: Room[]) {
  const res: Record<string, { left: boolean; right: boolean }> = {};
  for (const r of rooms) {
    const ids = r.nodeIds;
    for (let i = 0; i < ids.length; i++) {
      const u = ids[i], v = ids[(i + 1) % ids.length];
      const wall = Object.values(p.walls).find((w) => (w.a === u && w.b === v) || (w.a === v && w.b === u));
      if (!wall) continue;
      const entry = (res[wall.id] ||= { left: false, right: false });
      // polígono CCW → interior à esquerda de u→v
      if (wall.a === u) entry.left = true;
      else entry.right = true;
    }
  }
  return res;
}
