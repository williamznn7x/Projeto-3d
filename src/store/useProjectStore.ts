import { create } from 'zustand';
import { produce } from 'immer';
import { nanoid } from 'nanoid';
import type { Project, Vec2, Wall, Opening, Furniture, WallFace } from '../types';
import { createSampleProject } from '../data/sampleProject';
import { clampOffset, nodeIncidence } from '../geometry/walls';
import { projectToSegment, sub, norm, dot, mul, dist } from '../geometry/vec';
import type { CatalogItem } from '../data/catalog';

const STORAGE_KEY = 'planta3d:project:v1';
const HISTORY_LIMIT = 200;

interface ApplyOpts {
  /** registrar no histórico (padrão: true) */
  history?: boolean;
  /** agrupa alterações sucessivas com a mesma chave em um único passo (ex.: arrastar cor) */
  coalesce?: string;
}

export type LengthAnchor = 'start' | 'center' | 'end';

interface ProjectState {
  project: Project;
  past: Project[];
  future: Project[];
  lastCoalesce: { key: string; at: number } | null;

  apply: (fn: (d: Project) => void, opts?: ApplyOpts) => void;
  checkpoint: () => void;
  /** substitui o projeto por produce(base, fn) sem registrar histórico (arrastos) */
  applyFrom: (base: Project, fn: (d: Project) => void) => void;
  undo: () => void;
  redo: () => void;
  load: (p: Project) => void;
  resetSample: () => void;
  clearAll: () => void;

  addWall: (a: Vec2, b: Vec2, aNode?: string | null, bNode?: string | null) => { wallId: string; endNodeId: string };
  removeWall: (id: string) => void;
  setWallLength: (id: string, length: number, anchor: LengthAnchor, keepAngles: boolean) => void;
  setWallFace: (id: string, side: 'left' | 'right', face: Partial<WallFace>) => void;
  addOpening: (o: Omit<Opening, 'id'>) => string;
  addFurniture: (item: CatalogItem, at: Vec2) => string;
  duplicateFurniture: (id: string) => string | null;
}

function loadInitial(): Project {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Project;
      if (p && p.nodes && p.walls) return p;
    }
  } catch {
    /* ignora */
  }
  return createSampleProject();
}

/** Mantém aberturas dentro dos limites das paredes e remove as órfãs. */
function normalize(d: Project) {
  for (const o of Object.values(d.openings)) {
    const w = d.walls[o.wallId];
    if (!w) { delete d.openings[o.id]; continue; }
    const a = d.nodes[w.a], b = d.nodes[w.b];
    const L = Math.hypot(b.x - a.x, b.y - a.y);
    if (o.width > L - 0.04) o.width = Math.max(0.3, L - 0.04);
    o.offset = clampOffset(L, o.width, o.offset);
  }
}

/** Divide a parede no ponto p (projetado) e retorna o id do novo nó. */
function splitWall(d: Project, wallId: string, p: Vec2): string {
  const w = d.walls[wallId];
  const a = d.nodes[w.a], b = d.nodes[w.b];
  const pr = projectToSegment(p, a, b);
  const L = dist(a, b);
  const cut = pr.t * L;
  const nid = nanoid(8);
  d.nodes[nid] = { id: nid, x: pr.point.x, y: pr.point.y };
  const nw: Wall = JSON.parse(JSON.stringify(w));
  nw.id = nanoid(8);
  nw.a = nid;
  w.b = nid;
  d.walls[nw.id] = nw;
  for (const o of Object.values(d.openings)) {
    if (o.wallId !== wallId) continue;
    if (o.offset > cut) { o.wallId = nw.id; o.offset -= cut; }
  }
  return nid;
}

function findWallAt(d: Project, p: Vec2, tol = 0.02): string | null {
  for (const w of Object.values(d.walls)) {
    const a = d.nodes[w.a], b = d.nodes[w.b];
    const pr = projectToSegment(p, a, b);
    if (pr.distance < tol && pr.t > 0.001 && pr.t < 0.999) return w.id;
  }
  return null;
}

/** Altera o comprimento da parede movendo o(s) nó(s); com keepAngles translada paredes conectadas. */
export function stretchWall(d: Project, id: string, length: number, anchor: LengthAnchor, keepAngles: boolean) {
  const w = d.walls[id];
  if (!w || length < 0.05) return;
  const a = d.nodes[w.a], b = d.nodes[w.b];
  const dir = norm(sub(b, a));
  const cur = dist(a, b);
  const delta = length - cur;
  if (Math.abs(delta) < 1e-6) return;
  const moves: { nodeId: string; v: Vec2 }[] = [];
  if (anchor === 'start') moves.push({ nodeId: w.b, v: mul(dir, delta) });
  else if (anchor === 'end') moves.push({ nodeId: w.a, v: mul(dir, -delta) });
  else {
    moves.push({ nodeId: w.b, v: mul(dir, delta / 2) });
    moves.push({ nodeId: w.a, v: mul(dir, -delta / 2) });
  }
  const inc = nodeIncidence(d);
  const moved = new Set<string>();
  const moveNode = (nid: string, v: Vec2) => {
    if (moved.has(nid)) return;
    moved.add(nid);
    d.nodes[nid].x += v.x;
    d.nodes[nid].y += v.y;
  };
  for (const m of moves) {
    moveNode(m.nodeId, m.v);
    if (!keepAngles) continue;
    // translada as paredes conectadas (não colineares) para manter os ângulos
    for (const wid of inc[m.nodeId] || []) {
      if (wid === id) continue;
      const ow = d.walls[wid];
      const other = ow.a === m.nodeId ? ow.b : ow.a;
      const od = norm(sub(d.nodes[other], d.nodes[m.nodeId]));
      if (Math.abs(dot(od, dir)) > 0.98) continue;
      moveNode(other, m.v);
    }
  }
  // mantém aberturas no mesmo lugar físico quando o início se move
  const shiftA = anchor === 'end' ? delta : anchor === 'center' ? delta / 2 : 0;
  if (shiftA) for (const o of Object.values(d.openings)) if (o.wallId === id) o.offset += shiftA;
}

export const useProjectStore = create<ProjectState>((set, get) => ({
  project: loadInitial(),
  past: [],
  future: [],
  lastCoalesce: null,

  apply: (fn, opts = {}) => {
    const { history = true, coalesce } = opts;
    const st = get();
    const next = produce(st.project, (d) => { fn(d); normalize(d); });
    if (next === st.project) return;
    if (!history) { set({ project: next }); return; }
    const now = Date.now();
    const merge = coalesce && st.lastCoalesce && st.lastCoalesce.key === coalesce && now - st.lastCoalesce.at < 800;
    set({
      project: next,
      past: merge ? st.past : [...st.past, st.project].slice(-HISTORY_LIMIT),
      future: [],
      lastCoalesce: coalesce ? { key: coalesce, at: now } : null,
    });
  },

  applyFrom: (base, fn) => {
    set({ project: produce(base, (d) => { fn(d); normalize(d); }) });
  },

  checkpoint: () => {
    const st = get();
    set({ past: [...st.past, st.project].slice(-HISTORY_LIMIT), future: [], lastCoalesce: null });
  },

  undo: () => {
    const st = get();
    if (!st.past.length) return;
    const prev = st.past[st.past.length - 1];
    set({ project: prev, past: st.past.slice(0, -1), future: [st.project, ...st.future], lastCoalesce: null });
  },

  redo: () => {
    const st = get();
    if (!st.future.length) return;
    const [next, ...rest] = st.future;
    set({ project: next, past: [...st.past, st.project], future: rest, lastCoalesce: null });
  },

  load: (p) => {
    const st = get();
    set({ project: p, past: [...st.past, st.project], future: [] });
  },
  resetSample: () => get().load(createSampleProject()),
  clearAll: () =>
    get().apply((d) => {
      d.nodes = {}; d.walls = {}; d.openings = {}; d.furniture = {}; d.roomFinishes = {};
      d.name = 'Novo projeto';
    }),

  addWall: (aPt, bPt, aNode, bNode) => {
    let wallId = '', endNodeId = '';
    get().apply((d) => {
      const ensureNode = (pt: Vec2, existing?: string | null) => {
        if (existing && d.nodes[existing]) return existing;
        const onWall = findWallAt(d, pt);
        if (onWall) return splitWall(d, onWall, pt);
        const id = nanoid(8);
        d.nodes[id] = { id, x: pt.x, y: pt.y };
        return id;
      };
      const a = ensureNode(aPt, aNode);
      const b = ensureNode(bPt, bNode);
      if (a === b) return;
      const dup = Object.values(d.walls).some((w) => (w.a === a && w.b === b) || (w.a === b && w.b === a));
      endNodeId = b;
      if (dup) return;
      wallId = nanoid(8);
      d.walls[wallId] = {
        id: wallId, a, b, thickness: 0.15, height: 2.8,
        left: { color: '#f2efe8', texture: 'tinta-fosca' },
        right: { color: '#f2efe8', texture: 'tinta-fosca' },
      };
    });
    return { wallId, endNodeId };
  },

  removeWall: (id) =>
    get().apply((d) => {
      const w = d.walls[id];
      if (!w) return;
      delete d.walls[id];
      for (const o of Object.values(d.openings)) if (o.wallId === id) delete d.openings[o.id];
      const inc = nodeIncidence(d);
      for (const n of [w.a, w.b]) if (!inc[n]?.length) delete d.nodes[n];
    }),

  setWallLength: (id, length, anchor, keepAngles) =>
    get().apply((d) => stretchWall(d, id, length, anchor, keepAngles)),

  setWallFace: (id, side, face) =>
    get().apply((d) => { Object.assign(d.walls[id][side], face); }, { coalesce: `face:${id}:${side}` }),

  addOpening: (o) => {
    const id = nanoid(8);
    get().apply((d) => { d.openings[id] = { ...o, id }; });
    return id;
  },

  addFurniture: (item, at) => {
    const id = nanoid(8);
    get().apply((d) => {
      const f: Furniture = {
        id, type: item.type, name: item.name, category: item.category,
        x: at.x, y: at.y, rotation: 0, w: item.w, d: item.d, h: item.h, color: item.color, finish: item.finish,
      };
      d.furniture[id] = f;
    });
    return id;
  },

  duplicateFurniture: (fid) => {
    const src = get().project.furniture[fid];
    if (!src) return null;
    const id = nanoid(8);
    get().apply((d) => { d.furniture[id] = { ...src, id, x: src.x + 0.2, y: src.y + 0.2 }; });
    return id;
  },
}));

export { splitWall, findWallAt };

// persistência automática
let saveTimer: number | undefined;
useProjectStore.subscribe((s, prev) => {
  if (s.project === prev.project) return;
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(s.project)); } catch { /* cota */ }
  }, 300);
});
