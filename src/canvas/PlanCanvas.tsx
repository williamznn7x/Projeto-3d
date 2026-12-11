import { useEffect, useMemo, useRef, useState } from 'react';
import { Stage, Layer, Shape, Line, Group, Rect, Circle, Transformer } from 'react-konva';
import type Konva from 'konva';
import type { KonvaEventObject } from 'konva/lib/Node';
import { useProjectStore, stretchWall } from '../store/useProjectStore';
import { useUiStore, BASE_PX_PER_M } from '../store/useUiStore';
import { useDerived } from '../store/useDerived';
import type { Opening, Project, Vec2 } from '../types';
import { add, sub, mul, dot, dist, norm, perp, projectToSegment, deg, rotate, rad, len } from '../geometry/vec';
import { snapAngle, snapToGrid, findNodeNear, snapValue } from '../geometry/snap';
import { openingRect, clampOffset, type WallGeom } from '../geometry/walls';
import { raySegment } from '../geometry/collision';
import { floorPattern, FLOOR_DEFAULT_COLORS, FLOOR_TILE_M } from '../utils/patterns';
import { DimLine, WorldLabel, flat } from './draw';
import { FurnitureDetails, darken } from './FurnitureShape';
import { CATALOG } from '../data/catalog';

const BG = '#0c0d10';
const ACCENT = '#38bdf8';

type Drag =
  | { kind: 'pan'; start: Vec2; pan0: Vec2; moved: boolean }
  | { kind: 'furniture'; id: string; grab: Vec2; base: Project; start: Vec2; started: boolean }
  | { kind: 'opening'; id: string; base: Project; start: Vec2; started: boolean }
  | { kind: 'wallEnd'; wallId: string; end: 'a' | 'b'; base: Project; start: Vec2; started: boolean }
  | { kind: 'wallMove'; wallId: string; base: Project; start: Vec2; started: boolean };

interface WallDraft { start: Vec2; startNode: string | null; pressed: boolean }

export function PlanCanvas() {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const trRef = useRef<Konva.Transformer>(null);
  const furnRefs = useRef<Record<string, Konva.Group | null>>({});
  const dragRef = useRef<Drag | null>(null);
  const spaceRef = useRef(false);

  const project = useProjectStore((s) => s.project);
  const apply = useProjectStore((s) => s.apply);
  const applyFrom = useProjectStore((s) => s.applyFrom);
  const checkpoint = useProjectStore((s) => s.checkpoint);
  const addWall = useProjectStore((s) => s.addWall);
  const addOpening = useProjectStore((s) => s.addOpening);
  const addFurniture = useProjectStore((s) => s.addFurniture);

  const { tool, selection, zoom, pan, viewport } = useUiStore();
  const ui = useUiStore.getState;
  const derived = useDerived();
  const { geoms, rooms, interior, swings, collisions } = derived;

  const scale = BASE_PX_PER_M * zoom;
  const px = 1 / scale; // metros por pixel de tela
  const { settings } = project;

  const [hover, setHover] = useState<{ pt: Vec2; nodeId: string | null } | null>(null);
  const [draft, setDraft] = useState<WallDraft | null>(null);
  const [openingHover, setOpeningHover] = useState<{ wallId: string; offset: number } | null>(null);
  const [measure, setMeasure] = useState<{ a: Vec2; b: Vec2 | null } | null>(null);
  const [liveTf, setLiveTf] = useState<{ w: number; d: number; rot: number } | null>(null);
  const [cursorStyle, setCursorStyle] = useState('default');

  // ---------- tamanho do viewport ----------
  useEffect(() => {
    const el = containerRef.current!;
    const ro = new ResizeObserver(() => ui().setViewport(el.clientWidth, el.clientHeight));
    ro.observe(el);
    ui().setViewport(el.clientWidth, el.clientHeight);
    return () => ro.disconnect();
  }, [ui]);

  useEffect(() => {
    ui().setStage(stageRef.current);
    return () => ui().setStage(null);
  }, [ui]);

  // limpa estados de ferramenta ao trocar
  useEffect(() => {
    setDraft(null); setOpeningHover(null); setMeasure(null);
  }, [tool]);

  // solta arrastos iniciados mesmo se o mouse sair do canvas
  useEffect(() => {
    const up = () => { dragRef.current = null; };
    window.addEventListener('mouseup', up);
    return () => window.removeEventListener('mouseup', up);
  }, []);

  // tecla espaço = pan, Esc cancela
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (e.code === 'Space') { spaceRef.current = true; setCursorStyle('grab'); e.preventDefault(); }
      if (e.key === 'Escape') { setDraft(null); setMeasure(null); }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space') { spaceRef.current = false; setCursorStyle('default'); }
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, []);

  // Transformer no móvel selecionado
  useEffect(() => {
    const tr = trRef.current;
    if (!tr) return;
    const node = selection?.kind === 'furniture' && tool === 'select' ? furnRefs.current[selection.id] : null;
    tr.nodes(node ? [node] : []);
    tr.getLayer()?.batchDraw();
  }, [selection, tool, project.furniture]);

  // ---------- utilitários ----------
  const world = (): Vec2 => {
    const p = stageRef.current?.getRelativePointerPosition();
    return p ? { x: p.x, y: p.y } : { x: 0, y: 0 };
  };
  const screen = (): Vec2 => stageRef.current?.getPointerPosition() ?? { x: 0, y: 0 };

  const snapPoint = (raw: Vec2, from?: Vec2 | null, excludeNode?: string): { pt: Vec2; nodeId: string | null } => {
    const nodeId = findNodeNear(project, raw, 12 * px, excludeNode);
    if (nodeId) return { pt: { x: project.nodes[nodeId].x, y: project.nodes[nodeId].y }, nodeId };
    if (!settings.snap) return { pt: raw, nodeId: null };
    if (from) {
      const s = snapAngle(from, raw);
      if (s.snapped) {
        const d = sub(s.point, from);
        const l = snapValue(len(d), settings.gridSize);
        return { pt: add(from, mul(norm(d), l)), nodeId: null };
      }
    }
    // encaixe no eixo de uma parede existente (para criar junções em T)
    for (const g of Object.values(geoms)) {
      const pr = projectToSegment(raw, g.a, g.b);
      if (pr.distance < 8 * px && pr.t > 0.02 && pr.t < 0.98) {
        const l = snapValue(pr.t * g.length, settings.gridSize);
        return { pt: add(g.a, mul(g.dir, l)), nodeId: null };
      }
    }
    return { pt: snapToGrid(raw, settings.gridSize), nodeId: null };
  };

  const nearestWall = (p: Vec2, maxDist: number, prefer?: string) => {
    let best: { g: WallGeom; t: number; d: number } | null = null;
    for (const g of Object.values(geoms)) {
      const pr = projectToSegment(p, g.a, g.b);
      const dd = pr.distance - (g.wall.id === prefer ? 0.1 : 0);
      if (dd < maxDist && (!best || dd < best.d)) best = { g, t: pr.t, d: dd };
    }
    return best;
  };

  const openingDefaults = (kind: 'door' | 'window', wallId: string): Omit<Opening, 'id' | 'offset' | 'wallId'> => {
    const side = interior[wallId]?.left ? 'left' : interior[wallId]?.right ? 'right' : 'left';
    return kind === 'door'
      ? { kind, width: 0.8, height: 2.1, sill: 0, hinge: 'left', swingSide: side, frameColor: '#8b5e3c' }
      : { kind, width: 1.2, height: 1.2, sill: 1.0, hinge: 'left', swingSide: side, frameColor: '#e5e7eb' };
  };

  const commitWall = (end: { pt: Vec2; nodeId: string | null }) => {
    if (!draft) return;
    if (dist(draft.start, end.pt) < 0.05) return;
    const res = addWall(draft.start, end.pt, draft.startNode, end.nodeId);
    if (end.nodeId) setDraft(null);
    else setDraft({ start: end.pt, startNode: res.endNodeId || null, pressed: false });
  };

  // ---------- eventos do stage ----------
  const onMouseDown = (e: KonvaEventObject<MouseEvent>) => {
    const btn = e.evt.button;
    const w = world();
    if (btn === 2) { setDraft(null); return; }
    if (btn === 1 || spaceRef.current) {
      dragRef.current = { kind: 'pan', start: screen(), pan0: { ...ui().pan }, moved: false };
      setCursorStyle('grabbing');
      return;
    }
    if (tool === 'wall') {
      const s = snapPoint(w, draft?.start);
      if (!draft) setDraft({ start: s.pt, startNode: s.nodeId, pressed: true });
      else commitWall(s);
      return;
    }
    if (tool === 'door' || tool === 'window') {
      if (!openingHover) return;
      const g = geoms[openingHover.wallId];
      const defs = openingDefaults(tool, openingHover.wallId);
      if (g.length < defs.width + 0.06) return;
      const id = addOpening({ ...defs, wallId: openingHover.wallId, offset: clampOffset(g.length, defs.width, openingHover.offset) });
      ui().setTool('select');
      ui().select({ kind: 'opening', id });
      return;
    }
    if (tool === 'measure') {
      const s = snapPoint(w);
      if (!measure || measure.b) setMeasure({ a: s.pt, b: null });
      else setMeasure({ a: measure.a, b: snapPoint(w, measure.a).pt });
      return;
    }
    // seleção: clique no vazio → desmarca e inicia pan
    if (e.target === e.target.getStage()) {
      ui().select(null);
      dragRef.current = { kind: 'pan', start: screen(), pan0: { ...ui().pan }, moved: false };
    }
  };

  const beginDrag = (d: Drag) => { dragRef.current = d; };

  const onMouseMove = (e: KonvaEventObject<MouseEvent>) => {
    const w = world();
    ui().setCursor(w);
    const drag = dragRef.current;
    if (drag) {
      if (drag.kind === 'pan') {
        const s = screen();
        const delta = sub(s, drag.start);
        if (len(delta) > 2) drag.moved = true;
        ui().setView(ui().zoom, add(drag.pan0, delta));
        return;
      }
      if (!drag.started) {
        if (dist(w, drag.start) * scale < 3) return;
        checkpoint();
        drag.started = true;
        drag.base = useProjectStore.getState().project;
      }
      if (drag.kind === 'furniture') {
        let c = sub(w, drag.grab);
        if (settings.snap) c = snapToGrid(c, Math.min(settings.gridSize, 0.05));
        applyFrom(drag.base, (d) => { d.furniture[drag.id].x = c.x; d.furniture[drag.id].y = c.y; });
      } else if (drag.kind === 'opening') {
        const o = drag.base.openings[drag.id];
        const near = nearestWall(w, 0.6, o.wallId);
        if (near) {
          const off = snapValue(near.t * near.g.length, settings.snap ? 0.01 : 0.001);
          applyFrom(drag.base, (d) => {
            const op = d.openings[drag.id];
            if (op.wallId !== near.g.wall.id) {
              op.wallId = near.g.wall.id;
              const sides = interior[near.g.wall.id];
              if (sides) op.swingSide = sides.left ? 'left' : 'right';
            }
            op.offset = off;
          });
        }
      } else if (drag.kind === 'wallEnd') {
        const wall = drag.base.walls[drag.wallId];
        const fixedId = drag.end === 'b' ? wall.a : wall.b;
        const movingId = drag.end === 'b' ? wall.b : wall.a;
        const fixed = drag.base.nodes[fixedId];
        if (e.evt.altKey) {
          // movimento livre do nó
          const s = snapPoint(w, fixed, movingId);
          applyFrom(drag.base, (d) => { d.nodes[movingId].x = s.pt.x; d.nodes[movingId].y = s.pt.y; });
        } else {
          const moving = drag.base.nodes[movingId];
          const dir = norm(sub(moving, fixed));
          const L = Math.max(0.1, snapValue(dot(sub(w, fixed), dir), settings.snap ? 0.01 : 0.001));
          applyFrom(drag.base, (d) => stretchWall(d, drag.wallId, L, drag.end === 'b' ? 'start' : 'end', ui().keepAngles));
        }
      } else if (drag.kind === 'wallMove') {
        const wall = drag.base.walls[drag.wallId];
        const a = drag.base.nodes[wall.a], b = drag.base.nodes[wall.b];
        const n = perp(norm(sub(b, a)));
        const s = snapValue(dot(sub(w, drag.start), n), settings.snap ? 0.01 : 0.001);
        applyFrom(drag.base, (d) => {
          for (const id of [wall.a, wall.b]) {
            d.nodes[id].x = drag.base.nodes[id].x + n.x * s;
            d.nodes[id].y = drag.base.nodes[id].y + n.y * s;
          }
        });
      }
      return;
    }

    // pré-visualizações das ferramentas
    if (tool === 'wall') {
      setHover(snapPoint(w, draft?.start));
    } else if (tool === 'door' || tool === 'window') {
      const near = nearestWall(w, 0.5);
      setOpeningHover(near ? { wallId: near.g.wall.id, offset: snapValue(near.t * near.g.length, 0.01) } : null);
    } else if (tool === 'measure') {
      const s = snapPoint(w, measure && !measure.b ? measure.a : null);
      setHover(s);
    } else if (hover) setHover(null);
  };

  const onMouseUp = () => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (drag?.kind === 'pan') setCursorStyle(spaceRef.current ? 'grab' : 'default');
    if (tool === 'wall' && draft?.pressed) {
      const s = snapPoint(world(), draft.start);
      if (dist(s.pt, draft.start) > 0.08) commitWall(s);
      else setDraft({ ...draft, pressed: false });
    }
  };

  const onWheel = (e: KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const f = Math.exp(-e.evt.deltaY * 0.0015);
    ui().zoomBy(f, screen());
  };

  // ---------- drop do catálogo ----------
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const type = e.dataTransfer.getData('application/x-furniture');
    const item = CATALOG.find((c) => c.type === type);
    const stage = stageRef.current;
    if (!item || !stage) return;
    stage.setPointersPositions(e.nativeEvent);
    const p = stage.getRelativePointerPosition()!;
    const at = settings.snap ? snapToGrid(p, 0.05) : p;
    const id = addFurniture(item, at);
    ui().setTool('select');
    ui().select({ kind: 'furniture', id });
  };

  // ---------- handlers de elementos (modo seleção) ----------
  const isSelect = tool === 'select';
  const elDown = (e: KonvaEventObject<MouseEvent>, fn: () => void) => {
    if (!isSelect || e.evt.button !== 0 || spaceRef.current) return;
    e.cancelBubble = true;
    fn();
  };

  // ---------- grade ----------
  const gridShape = useMemo(() => {
    if (!settings.grid) return null;
    return (
      <Shape
        listening={false}
        sceneFunc={(ctx) => {
          const st = ui();
          const s = BASE_PX_PER_M * st.zoom;
          const x0 = -st.pan.x / s, y0 = -st.pan.y / s;
          const x1 = x0 + st.viewport.w / s, y1 = y0 + st.viewport.h / s;
          const minor = s * 0.1 >= 9 ? 0.1 : s * 0.5 >= 9 ? 0.5 : 1;
          const major = s >= 25 ? 1 : 5;
          const drawSet = (stepM: number, color: string, width: number) => {
            ctx.beginPath();
            for (let x = Math.floor(x0 / stepM) * stepM; x <= x1; x += stepM) { ctx.moveTo(x, y0); ctx.lineTo(x, y1); }
            for (let y = Math.floor(y0 / stepM) * stepM; y <= y1; y += stepM) { ctx.moveTo(x0, y); ctx.lineTo(x1, y); }
            ctx.setAttr('strokeStyle', color);
            ctx.setAttr('lineWidth', width / s);
            ctx.stroke();
          };
          if (minor < major) drawSet(minor, 'rgba(255,255,255,0.035)', 1);
          drawSet(major, 'rgba(255,255,255,0.08)', 1);
          ctx.beginPath();
          ctx.moveTo(x0, 0); ctx.lineTo(x1, 0); ctx.moveTo(0, y0); ctx.lineTo(0, y1);
          ctx.setAttr('strokeStyle', 'rgba(56,189,248,0.18)');
          ctx.setAttr('lineWidth', 1 / s);
          ctx.stroke();
        }}
      />
    );
  }, [settings.grid, ui]);

  // ---------- renderização ----------
  const selWall = selection?.kind === 'wall' ? geoms[selection.id] : null;
  const selFurn = selection?.kind === 'furniture' ? project.furniture[selection.id] : null;

  const furnitureDistances = useMemo(() => {
    if (!selFurn) return [];
    const r = rad(selFurn.rotation);
    const dirs = [
      { v: rotate({ x: 1, y: 0 }, r), h: selFurn.w / 2 },
      { v: rotate({ x: -1, y: 0 }, r), h: selFurn.w / 2 },
      { v: rotate({ x: 0, y: 1 }, r), h: selFurn.d / 2 },
      { v: rotate({ x: 0, y: -1 }, r), h: selFurn.d / 2 },
    ];
    const out: { a: Vec2; b: Vec2; d: number }[] = [];
    for (const { v: dv, h } of dirs) {
      const origin = add({ x: selFurn.x, y: selFurn.y }, mul(dv, h));
      let best = Infinity;
      for (const g of Object.values(geoms)) {
        const poly = g.polygon;
        for (let i = 0; i < poly.length; i++) {
          const t = raySegment(origin, dv, poly[i], poly[(i + 1) % poly.length]);
          if (t !== null && t < best) best = t;
        }
      }
      if (best < 6 && best > 0.005) out.push({ a: origin, b: add(origin, mul(dv, best)), d: best });
    }
    return out;
  }, [selFurn, geoms]);

  return (
    <div
      ref={containerRef}
      className="absolute inset-0"
      style={{ background: BG, cursor: tool === 'select' ? cursorStyle : 'crosshair' }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDrop}
      onContextMenu={(e) => e.preventDefault()}
    >
      <Stage
        ref={stageRef}
        width={viewport.w}
        height={viewport.h}
        x={pan.x}
        y={pan.y}
        scaleX={scale}
        scaleY={scale}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
        onMouseLeave={() => ui().setCursor(null)}
        onWheel={onWheel}
        onDblClick={() => setDraft(null)}
      >
        <Layer listening={false}>{gridShape}</Layer>

        <Layer>
          {/* Pisos dos cômodos */}
          {rooms.map((r) => {
            const fin = project.roomFinishes[r.key];
            const floor = fin?.floor ?? 'porcelanato';
            const color = fin?.floorColor ?? FLOOR_DEFAULT_COLORS[floor];
            const pat = floor === 'nenhum' ? null : floorPattern(floor, color);
            const k = FLOOR_TILE_M[floor] / 256;
            const selected = selection?.kind === 'room' && selection.id === r.key;
            return (
              <Group key={r.key}>
                <Line
                  points={flat(r.innerPolygon)}
                  closed
                  fill={pat ? undefined : color}
                  fillPatternImage={pat as unknown as HTMLImageElement}
                  fillPatternScale={{ x: k, y: k }}
                  fillPatternRepeat="repeat"
                  opacity={0.55}
                  stroke={selected ? ACCENT : undefined}
                  strokeWidth={2}
                  strokeScaleEnabled={false}
                  onMouseDown={(e) => elDown(e, () => {
                    ui().select({ kind: 'room', id: r.key });
                    dragRef.current = { kind: 'pan', start: screen(), pan0: { ...ui().pan }, moved: false };
                  })}
                />
                {(fin?.rugs ?? []).map((rug) => (
                  <Rect
                    key={rug.id}
                    x={r.centroid.x + rug.dx - rug.w / 2}
                    y={r.centroid.y + rug.dy - rug.d / 2}
                    width={rug.w}
                    height={rug.d}
                    fill={rug.color}
                    opacity={0.85}
                    cornerRadius={0.03}
                    stroke="rgba(0,0,0,0.4)"
                    strokeWidth={1}
                    strokeScaleEnabled={false}
                    dash={[4, 3]}
                    onMouseDown={(e) => elDown(e, () => ui().select({ kind: 'room', id: r.key }))}
                  />
                ))}
              </Group>
            );
          })}

          {/* Paredes */}
          {Object.values(geoms).map((g) => {
            const selected = selWall?.wall.id === g.wall.id;
            return (
              <Group key={g.wall.id}>
                <Line
                  points={flat(g.polygon)}
                  closed
                  fill={selected ? '#52525b' : '#3f3f46'}
                  stroke={selected ? ACCENT : '#a1a1aa'}
                  strokeWidth={selected ? 1.6 : 1}
                  strokeScaleEnabled={false}
                  hitStrokeWidth={10}
                  onMouseEnter={() => isSelect && setCursorStyle('move')}
                  onMouseLeave={() => isSelect && setCursorStyle(spaceRef.current ? 'grab' : 'default')}
                  onMouseDown={(e) => elDown(e, () => {
                    ui().select({ kind: 'wall', id: g.wall.id });
                    beginDrag({ kind: 'wallMove', wallId: g.wall.id, base: project, start: world(), started: false });
                  })}
                />
                {/* faixas de pintura das faces */}
                <Line points={flat([g.leftA, g.leftB])} stroke={g.wall.left.color} strokeWidth={3} strokeScaleEnabled={false} listening={false} />
                <Line points={flat([g.rightA, g.rightB])} stroke={g.wall.right.color} strokeWidth={3} strokeScaleEnabled={false} listening={false} />
              </Group>
            );
          })}

          {/* Aberturas */}
          {Object.values(project.openings).map((o) => {
            const g = geoms[o.wallId];
            if (!g) return null;
            const rect = openingRect(g, o);
            const selected = selection?.kind === 'opening' && selection.id === o.id;
            const sw = swings[o.id];
            const c = add(g.a, mul(g.dir, o.offset));
            const hw = mul(g.dir, o.width / 2);
            const color = selected ? ACCENT : '#e4e4e7';
            return (
              <Group
                key={o.id}
                onMouseDown={(e) => elDown(e, () => {
                  ui().select({ kind: 'opening', id: o.id });
                  beginDrag({ kind: 'opening', id: o.id, base: project, start: world(), started: false });
                })}
                onMouseEnter={() => isSelect && setCursorStyle('ew-resize')}
                onMouseLeave={() => isSelect && setCursorStyle('default')}
              >
                <Line points={flat(rect)} closed fill={BG} stroke={color} strokeWidth={1} strokeScaleEnabled={false} />
                {o.kind === 'window' ? (
                  <>
                    <Line points={flat([sub(c, hw), add(c, hw)])} stroke={o.frameColor} strokeWidth={2} strokeScaleEnabled={false} listening={false} />
                    <Line points={flat([add(sub(c, hw), mul(g.normal, g.wall.thickness / 4)), add(add(c, hw), mul(g.normal, g.wall.thickness / 4))])} stroke={color} strokeWidth={1} strokeScaleEnabled={false} listening={false} />
                    <Line points={flat([add(sub(c, hw), mul(g.normal, -g.wall.thickness / 4)), add(add(c, hw), mul(g.normal, -g.wall.thickness / 4))])} stroke={color} strokeWidth={1} strokeScaleEnabled={false} listening={false} />
                  </>
                ) : sw ? (
                  <>
                    <Line points={flat(sw.sector)} closed fill="rgba(56,189,248,0.06)" listening={false} />
                    <Shape
                      listening={false}
                      stroke={color}
                      strokeWidth={1}
                      dash={[5, 4]}
                      strokeScaleEnabled={false}
                      sceneFunc={(ctx, shape) => {
                        ctx.beginPath();
                        ctx.arc(sw.hinge.x, sw.hinge.y, sw.radius, sw.startAngle, sw.endAngle, sw.anticlockwise);
                        ctx.strokeShape(shape);
                      }}
                    />
                    <Line points={flat([sw.hinge, sw.leafEnd])} stroke={o.frameColor} strokeWidth={3} strokeScaleEnabled={false} listening={false} />
                  </>
                ) : null}
                <Line points={flat(rect)} closed fill="transparent" />
              </Group>
            );
          })}

          {/* Móveis */}
          {Object.values(project.furniture).map((f) => {
            const hit = collisions[f.id];
            const selected = selection?.kind === 'furniture' && selection.id === f.id;
            const stroke = hit ? '#ef4444' : selected ? ACCENT : darken(f.color, 70);
            return (
              <Group
                key={f.id}
                ref={(n) => { furnRefs.current[f.id] = n; }}
                x={f.x}
                y={f.y}
                rotation={f.rotation}
                onMouseDown={(e) => elDown(e, () => {
                  ui().select({ kind: 'furniture', id: f.id });
                  beginDrag({ kind: 'furniture', id: f.id, grab: sub(world(), { x: f.x, y: f.y }), base: project, start: world(), started: false });
                })}
                onMouseEnter={() => isSelect && setCursorStyle('move')}
                onMouseLeave={() => isSelect && setCursorStyle('default')}
                onTransform={(e) => {
                  const n = e.target;
                  setLiveTf({ w: f.w * Math.abs(n.scaleX()), d: f.d * Math.abs(n.scaleY()), rot: n.rotation() });
                }}
                onTransformEnd={(e) => {
                  const n = e.target;
                  const minS = 0.05;
                  let nw = Math.max(minS, f.w * Math.abs(n.scaleX()));
                  let nd = Math.max(minS, f.d * Math.abs(n.scaleY()));
                  if (settings.snap) { nw = snapValue(nw, 0.01); nd = snapValue(nd, 0.01); }
                  const x = n.x(), y = n.y();
                  let rot = ((n.rotation() % 360) + 360) % 360;
                  rot = Math.round(rot * 10) / 10;
                  n.scaleX(1); n.scaleY(1);
                  setLiveTf(null);
                  apply((d) => { Object.assign(d.furniture[f.id], { w: nw, d: nd, x, y, rotation: rot }); });
                }}
              >
                <Rect x={-f.w / 2} y={-f.d / 2} width={f.w} height={f.d} fill={f.color} opacity={0.92} cornerRadius={0.02} stroke={stroke} strokeWidth={hit || selected ? 2 : 1} strokeScaleEnabled={false} />
                <FurnitureDetails f={f} stroke={darken(f.color, 70)} />
                {hit && <Rect x={-f.w / 2} y={-f.d / 2} width={f.w} height={f.d} fill="rgba(239,68,68,0.28)" listening={false} />}
              </Group>
            );
          })}

          {/* Rótulos dos cômodos */}
          {rooms.map((r) => (
            <WorldLabel
              key={`lbl-${r.key}`}
              at={r.centroid}
              px={px}
              size={12}
              bold
              text={`${project.roomFinishes[r.key]?.name ?? 'Ambiente'}\n${r.area.toFixed(2)} m²`}
              bg="rgba(9,9,11,0.55)"
            />
          ))}

          <Transformer
            ref={trRef}
            rotateEnabled
            rotationSnaps={Array.from({ length: 24 }, (_, i) => i * 15)}
            rotationSnapTolerance={6}
            keepRatio={false}
            flipEnabled={false}
            ignoreStroke
            anchorSize={9}
            anchorCornerRadius={2}
            anchorStroke={ACCENT}
            anchorFill="#0c0d10"
            borderStroke={ACCENT}
            borderDash={[4, 3]}
            rotateAnchorOffset={24}
            boundBoxFunc={(oldB, newB) => (newB.width < 5 || newB.height < 5 ? oldB : newB)}
          />
          {liveTf && selFurn && (
            <WorldLabel
              at={{ x: selFurn.x, y: selFurn.y }}
              px={px}
              text={`${Math.round(liveTf.w * 100)} × ${Math.round(liveTf.d * 100)} cm · ${Math.round(liveTf.rot)}°`}
              color={ACCENT}
            />
          )}

          {/* Cotas */}
          {settings.showDimensions && Object.values(geoms).map((g) => {
            const sides = interior[g.wall.id];
            const items = [];
            const lenL = dist(g.leftA, g.leftB), lenR = dist(g.rightA, g.rightB);
            if (sides) {
              // face interna e externa
              const inSide: 'left' | 'right' = sides.left ? 'left' : 'right';
              const both = sides.left && sides.right;
              const pts = (s: 'left' | 'right') => (s === 'left' ? [g.leftA, g.leftB] : [g.rightA, g.rightB]);
              const nrm = (s: 'left' | 'right') => (s === 'left' ? g.normal : mul(g.normal, -1));
              const [p1, p2] = pts(inSide);
              items.push(<DimLine key="in" p1={p1} p2={p2} side={nrm(inSide)} offset={0.22} px={px} label={`${(inSide === 'left' ? lenL : lenR).toFixed(2)} m`} color="#a5b4fc" />);
              if (!both) {
                const outSide = inSide === 'left' ? 'right' : 'left';
                const [q1, q2] = pts(outSide);
                items.push(<DimLine key="out" p1={q1} p2={q2} side={nrm(outSide)} offset={0.4} px={px} label={`${(outSide === 'left' ? lenL : lenR).toFixed(2)} m`} />);
              }
            } else {
              items.push(<DimLine key="ax" p1={g.a} p2={g.b} side={g.normal} offset={g.wall.thickness / 2 + 0.3} px={px} label={`${g.length.toFixed(2)} m`} />);
            }
            return <Group key={`dim-${g.wall.id}`} listening={false}>{items}</Group>;
          })}

          {/* Distâncias do móvel selecionado às paredes */}
          {furnitureDistances.map((fd, i) => (
            <Group key={`fd-${i}`} listening={false}>
              <Line points={flat([fd.a, fd.b])} stroke="#fbbf24" strokeWidth={1} dash={[3, 3]} strokeScaleEnabled={false} />
              <WorldLabel at={mul(add(fd.a, fd.b), 0.5)} px={px} text={`${Math.round(fd.d * 100)} cm`} color="#fbbf24" size={10} />
            </Group>
          ))}

          {/* Alças da parede selecionada */}
          {selWall && isSelect && (
            <Group>
              <WorldLabel
                at={add(mul(add(selWall.a, selWall.b), 0.5), mul(selWall.normal, -(selWall.wall.thickness / 2 + 0.12)))}
                px={px}
                text={`${selWall.length.toFixed(2)} m`}
                angle={deg(Math.atan2(selWall.dir.y, selWall.dir.x))}
                color="#0c0d10"
                bg={ACCENT}
                bold
              />
              {(['a', 'b'] as const).map((end) => {
                const p = end === 'a' ? selWall.a : selWall.b;
                return (
                  <Circle
                    key={end}
                    x={p.x}
                    y={p.y}
                    radius={7 * px}
                    fill="#0c0d10"
                    stroke={ACCENT}
                    strokeWidth={2}
                    strokeScaleEnabled={false}
                    onMouseEnter={() => setCursorStyle('crosshair')}
                    onMouseLeave={() => setCursorStyle('default')}
                    onMouseDown={(e) => elDown(e, () => beginDrag({ kind: 'wallEnd', wallId: selWall.wall.id, end, base: project, start: world(), started: false }))}
                  />
                );
              })}
              {(() => {
                const m = mul(add(selWall.a, selWall.b), 0.5);
                return (
                  <Rect
                    x={m.x}
                    y={m.y}
                    width={12 * px}
                    height={12 * px}
                    offsetX={6 * px}
                    offsetY={6 * px}
                    rotation={deg(Math.atan2(selWall.dir.y, selWall.dir.x)) + 45}
                    fill={ACCENT}
                    stroke="#0c0d10"
                    strokeWidth={1.5}
                    strokeScaleEnabled={false}
                    onMouseEnter={() => setCursorStyle('move')}
                    onMouseLeave={() => setCursorStyle('default')}
                    onMouseDown={(e) => elDown(e, () => beginDrag({ kind: 'wallMove', wallId: selWall.wall.id, base: project, start: world(), started: false }))}
                  />
                );
              })()}
            </Group>
          )}

          {/* Pré-visualização: parede */}
          {tool === 'wall' && hover && (
            <Group listening={false}>
              {draft && (() => {
                const d = sub(hover.pt, draft.start);
                const L = len(d);
                if (L < 1e-4) return null;
                const n = mul(perp(norm(d)), 0.075);
                const poly = [add(draft.start, n), add(hover.pt, n), sub(hover.pt, n), sub(draft.start, n)];
                let ang = -deg(Math.atan2(d.y, d.x));
                if (ang < 0) ang += 360;
                return (
                  <>
                    <Line points={flat(poly)} closed fill="rgba(56,189,248,0.25)" stroke={ACCENT} strokeWidth={1} strokeScaleEnabled={false} />
                    <WorldLabel
                      at={add(mul(add(draft.start, hover.pt), 0.5), mul(perp(norm(d)), 0.3))}
                      px={px}
                      text={`${L.toFixed(2)} m · ${ang.toFixed(0)}°`}
                      color="#0c0d10"
                      bg={ACCENT}
                      bold
                    />
                  </>
                );
              })()}
              <Circle x={hover.pt.x} y={hover.pt.y} radius={(hover.nodeId ? 7 : 4) * px} stroke={ACCENT} strokeWidth={1.5} strokeScaleEnabled={false} fill={hover.nodeId ? 'rgba(56,189,248,0.3)' : undefined} />
            </Group>
          )}

          {/* Pré-visualização: porta / janela */}
          {(tool === 'door' || tool === 'window') && openingHover && geoms[openingHover.wallId] && (() => {
            const g = geoms[openingHover.wallId];
            const defs = openingDefaults(tool, g.wall.id);
            const fits = g.length >= defs.width + 0.06;
            const o = { ...defs, id: 'preview', wallId: g.wall.id, offset: clampOffset(g.length, defs.width, openingHover.offset) } as Opening;
            return (
              <Line listening={false} points={flat(openingRect(g, o))} closed fill={fits ? 'rgba(56,189,248,0.35)' : 'rgba(239,68,68,0.4)'} stroke={fits ? ACCENT : '#ef4444'} strokeWidth={1.5} strokeScaleEnabled={false} />
            );
          })()}

          {/* Régua */}
          {tool === 'measure' && (() => {
            const a = measure?.a;
            const b = measure?.b ?? (measure && hover ? hover.pt : null);
            return (
              <Group listening={false}>
                {hover && <Circle x={hover.pt.x} y={hover.pt.y} radius={4 * px} stroke="#fbbf24" strokeWidth={1.5} strokeScaleEnabled={false} />}
                {a && b && dist(a, b) > 1e-3 && (
                  <>
                    <Line points={flat([a, b])} stroke="#fbbf24" strokeWidth={1.5} strokeScaleEnabled={false} />
                    <Circle x={a.x} y={a.y} radius={3 * px} fill="#fbbf24" />
                    <Circle x={b.x} y={b.y} radius={3 * px} fill="#fbbf24" />
                    <WorldLabel
                      at={add(mul(add(a, b), 0.5), mul(perp(norm(sub(b, a))), 0.18))}
                      px={px}
                      text={`${dist(a, b).toFixed(3)} m`}
                      angle={deg(Math.atan2(b.y - a.y, b.x - a.x))}
                      color="#0c0d10"
                      bg="#fbbf24"
                      bold
                    />
                  </>
                )}
              </Group>
            );
          })()}
        </Layer>
      </Stage>
    </div>
  );
}
