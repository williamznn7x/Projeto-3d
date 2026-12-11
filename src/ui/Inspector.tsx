import { nanoid } from 'nanoid';
import { Copy, Trash2, RotateCcw, RotateCw, AlertTriangle, Plus, X, Scissors, DoorOpen, AppWindow, BrickWall, Sofa, Square } from 'lucide-react';
import { useProjectStore, splitWall } from '../store/useProjectStore';
import { useUiStore } from '../store/useUiStore';
import { useUiPrefs } from '../store/useUiPrefs';
import { useDerived, type Derived } from '../store/useDerived';
import type { FloorType, FurnitureFinish, WallTexture } from '../types';
import { LengthField, NumberField, ColorField, Row, Section, Segmented, Select } from './inputs';
import { FINISHES } from '../data/catalog';
import { FLOOR_LABELS, FLOOR_DEFAULT_COLORS, WALL_TEXTURE_LABELS } from '../utils/patterns';
import { deg, add, mul } from '../geometry/vec';

const TEXTURES = (Object.keys(WALL_TEXTURE_LABELS) as WallTexture[]).map((id) => ({ id, label: WALL_TEXTURE_LABELS[id] }));
const FLOORS = (Object.keys(FLOOR_LABELS) as FloorType[]).map((id) => ({ id, label: FLOOR_LABELS[id] }));

export function Inspector() {
  const selection = useUiStore((s) => s.selection);
  const derived = useDerived();
  const project = useProjectStore((s) => s.project);
  if (!selection) return null;
  const exists =
    (selection.kind === 'wall' && project.walls[selection.id]) ||
    (selection.kind === 'opening' && project.openings[selection.id]) ||
    (selection.kind === 'furniture' && project.furniture[selection.id]) ||
    (selection.kind === 'room' && derived.rooms.some((r) => r.key === selection.id));
  if (!exists) return null;

  return (
    <aside className="panel absolute right-3 top-16 bottom-12 w-72 flex flex-col overflow-hidden z-20" data-testid="inspector">
      <Header />
      <div className="flex-1 overflow-y-auto px-4 py-3 text-xs">
        {selection.kind === 'wall' && <WallInspector id={selection.id} derived={derived} />}
        {selection.kind === 'opening' && <OpeningInspector id={selection.id} derived={derived} />}
        {selection.kind === 'furniture' && <FurnitureInspector id={selection.id} derived={derived} />}
        {selection.kind === 'room' && <RoomInspector id={selection.id} derived={derived} />}
      </div>
    </aside>
  );
}

function Header() {
  const selection = useUiStore((s) => s.selection)!;
  const { unit, setUnit } = useUiPrefs();
  const project = useProjectStore((s) => s.project);
  const meta = {
    wall: { icon: <BrickWall size={14} />, title: 'Parede' },
    opening: {
      icon: selection.kind === 'opening' && project.openings[selection.id]?.kind === 'window' ? <AppWindow size={14} /> : <DoorOpen size={14} />,
      title: selection.kind === 'opening' && project.openings[selection.id]?.kind === 'window' ? 'Janela' : 'Porta',
    },
    furniture: { icon: <Sofa size={14} />, title: selection.kind === 'furniture' ? project.furniture[selection.id]?.name ?? 'Móvel' : 'Móvel' },
    room: { icon: <Square size={14} />, title: 'Ambiente' },
    node: { icon: null, title: 'Nó' },
  }[selection.kind];
  return (
    <div className="flex items-center justify-between px-4 h-11 border-b border-white/10">
      <div className="flex items-center gap-2 text-sm font-medium text-zinc-100 truncate">
        <span className="text-sky-300">{meta.icon}</span>
        <span className="truncate">{meta.title}</span>
      </div>
      <Segmented value={unit} onChange={setUnit} options={[{ id: 'm', label: 'm' }, { id: 'cm', label: 'cm' }]} />
    </div>
  );
}

function DangerButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className="flex-1 inline-flex items-center justify-center gap-1.5 h-8 rounded-md text-[11px] text-red-300 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20">
      {children}
    </button>
  );
}
function GhostButton({ onClick, children, title }: { onClick: () => void; children: React.ReactNode; title?: string }) {
  return (
    <button title={title} onClick={onClick} className="flex-1 inline-flex items-center justify-center gap-1.5 h-8 rounded-md text-[11px] text-zinc-200 bg-white/5 hover:bg-white/10 border border-white/10">
      {children}
    </button>
  );
}

// ---------------------------------------------------------------- Parede
function WallInspector({ id, derived }: { id: string; derived: Derived }) {
  const wall = useProjectStore((s) => s.project.walls[id]);
  const apply = useProjectStore((s) => s.apply);
  const setWallLength = useProjectStore((s) => s.setWallLength);
  const setWallFace = useProjectStore((s) => s.setWallFace);
  const removeWall = useProjectStore((s) => s.removeWall);
  const { lengthAnchor, setLengthAnchor, keepAngles, setKeepAngles, select } = useUiStore();
  const g = derived.geoms[id];
  if (!wall || !g) return null;
  const sides = derived.interior[id];
  const inner: 'left' | 'right' | null = sides ? (sides.left && sides.right ? null : sides.left ? 'left' : 'right') : null;
  const faces: { side: 'left' | 'right'; title: string }[] = inner
    ? [{ side: inner, title: 'Face interna' }, { side: inner === 'left' ? 'right' : 'left', title: 'Face externa' }]
    : [{ side: 'left', title: 'Face A' }, { side: 'right', title: 'Face B' }];
  let angle = -deg(Math.atan2(g.dir.y, g.dir.x));
  if (angle < 0) angle += 360;

  return (
    <>
      <Section title="Dimensões">
        <Row label="Comprimento (eixo)">
          <LengthField testId="wall-length" value={g.length} min={0.1} max={100} onCommit={(v) => setWallLength(id, v, lengthAnchor, keepAngles)} />
        </Row>
        <Row label="Expandir a partir de">
          <Segmented
            value={lengthAnchor}
            onChange={setLengthAnchor}
            options={[
              { id: 'start', label: 'Início', title: 'Mantém o início fixo e estica o fim' },
              { id: 'center', label: 'Centro', title: 'Estica igualmente para os dois lados' },
              { id: 'end', label: 'Fim', title: 'Mantém o fim fixo e estica o início' },
            ]}
          />
        </Row>
        <label className="flex items-center gap-2 text-[11px] text-zinc-400 cursor-pointer">
          <input type="checkbox" checked={keepAngles} onChange={(e) => setKeepAngles(e.target.checked)} className="accent-sky-400" />
          Manter ângulos (arrasta paredes conectadas)
        </label>
        <div className="grid grid-cols-2 gap-2">
          <Row label="Espessura">
            <LengthField value={wall.thickness} min={0.05} max={1} onCommit={(v) => apply((d) => { d.walls[id].thickness = v; })} />
          </Row>
          <Row label="Altura">
            <LengthField value={wall.height} min={0.5} max={10} onCommit={(v) => apply((d) => { d.walls[id].height = v; })} />
          </Row>
        </div>
        <div className="flex justify-between text-[10px] text-zinc-500">
          <span>Ângulo: {angle.toFixed(1)}°</span>
          <span>Faces: {Math.hypot(g.leftA.x - g.leftB.x, g.leftA.y - g.leftB.y).toFixed(2)} / {Math.hypot(g.rightA.x - g.rightB.x, g.rightA.y - g.rightB.y).toFixed(2)} m</span>
        </div>
      </Section>

      {faces.map(({ side, title }) => (
        <Section key={side} title={`${title} — pintura`}>
          <ColorField testId={`wall-color-${title.includes('interna') || title === 'Face A' ? 'inner' : 'outer'}`} value={wall[side].color} onChange={(c) => setWallFace(id, side, { color: c })} />
          <Row label="Textura">
            <Select value={wall[side].texture} options={TEXTURES} onChange={(t) => setWallFace(id, side, { texture: t })} />
          </Row>
        </Section>
      ))}

      <Section title="Ações">
        <div className="flex gap-2">
          <GhostButton
            title="Divide a parede ao meio criando um nó (para junções em T)"
            onClick={() => apply((d) => { splitWall(d, id, add(g.a, mul(g.dir, g.length / 2))); })}
          >
            <Scissors size={13} /> Dividir
          </GhostButton>
          <DangerButton onClick={() => { removeWall(id); select(null); }}>
            <Trash2 size={13} /> Excluir
          </DangerButton>
        </div>
        <p className="text-[10px] text-zinc-500 leading-relaxed">
          Arraste as alças circulares para esticar (Alt = mover livremente) e o losango central para deslocar a parede.
        </p>
      </Section>
    </>
  );
}

// ---------------------------------------------------------------- Abertura
function OpeningInspector({ id, derived }: { id: string; derived: Derived }) {
  const o = useProjectStore((s) => s.project.openings[id]);
  const apply = useProjectStore((s) => s.apply);
  const select = useUiStore((s) => s.select);
  if (!o) return null;
  const g = derived.geoms[o.wallId];
  const sides = derived.interior[o.wallId];
  const innerSide: 'left' | 'right' | null = sides && !(sides.left && sides.right) ? (sides.left ? 'left' : 'right') : null;
  const set = (fn: (x: typeof o) => void, coalesce?: string) => apply((d) => fn(d.openings[id]), coalesce ? { coalesce } : undefined);

  return (
    <>
      <Section title="Dimensões">
        <div className="grid grid-cols-2 gap-2">
          <Row label="Largura">
            <LengthField testId="opening-width" value={o.width} min={0.3} max={g ? g.length - 0.04 : 5} onCommit={(v) => set((x) => { x.width = v; })} />
          </Row>
          <Row label="Altura">
            <LengthField value={o.height} min={0.2} max={g ? g.wall.height - o.sill : 3} onCommit={(v) => set((x) => { x.height = v; })} />
          </Row>
          {o.kind === 'window' && (
            <Row label="Peitoril">
              <LengthField value={o.sill} min={0} max={g ? g.wall.height - 0.2 : 3} onCommit={(v) => set((x) => { x.sill = v; })} />
            </Row>
          )}
          <Row label="Dist. do início">
            <LengthField value={o.offset - o.width / 2} min={0} max={g ? g.length : 100} onCommit={(v) => set((x) => { x.offset = v + x.width / 2; })} />
          </Row>
        </div>
      </Section>

      {o.kind === 'door' && (
        <Section title="Abertura">
          <Row label="Dobradiça">
            <Segmented value={o.hinge} onChange={(v) => set((x) => { x.hinge = v; })} options={[{ id: 'left', label: 'Esquerda' }, { id: 'right', label: 'Direita' }]} />
          </Row>
          <Row label="Sentido">
            {innerSide ? (
              <Segmented
                value={o.swingSide === innerSide ? 'in' : 'out'}
                onChange={(v) => set((x) => { x.swingSide = v === 'in' ? innerSide : innerSide === 'left' ? 'right' : 'left'; })}
                options={[{ id: 'in', label: 'Para dentro' }, { id: 'out', label: 'Para fora' }]}
              />
            ) : (
              <Segmented value={o.swingSide} onChange={(v) => set((x) => { x.swingSide = v; })} options={[{ id: 'left', label: 'Lado A' }, { id: 'right', label: 'Lado B' }]} />
            )}
          </Row>
        </Section>
      )}

      <Section title="Esquadria">
        <ColorField value={o.frameColor} onChange={(c) => set((x) => { x.frameColor = c; }, `frame:${id}`)} />
      </Section>

      <Section title="Ações">
        <div className="flex gap-2">
          <DangerButton onClick={() => { apply((d) => { delete d.openings[id]; }); select(null); }}>
            <Trash2 size={13} /> Excluir
          </DangerButton>
        </div>
      </Section>
    </>
  );
}

// ---------------------------------------------------------------- Móvel
function FurnitureInspector({ id, derived }: { id: string; derived: Derived }) {
  const f = useProjectStore((s) => s.project.furniture[id]);
  const apply = useProjectStore((s) => s.apply);
  const duplicate = useProjectStore((s) => s.duplicateFurniture);
  const select = useUiStore((s) => s.select);
  if (!f) return null;
  const set = (fn: (x: typeof f) => void, coalesce?: string) => apply((d) => fn(d.furniture[id]), coalesce ? { coalesce } : undefined);
  const rot = (delta: number) => set((x) => { x.rotation = (((x.rotation + delta) % 360) + 360) % 360; });

  return (
    <>
      {derived.collisions[id] && (
        <div className="mb-3 flex items-start gap-2 rounded-md bg-red-500/10 border border-red-500/30 px-2.5 py-2 text-[11px] text-red-200">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" />
          Conflito: o móvel sobrepõe uma parede ou bloqueia a abertura de uma porta.
        </div>
      )}
      <Section title="Dimensões">
        <div className="grid grid-cols-3 gap-2">
          <Row label="Largura (L)">
            <LengthField testId="furn-w" value={f.w} min={0.05} max={10} onCommit={(v) => set((x) => { x.w = v; })} />
          </Row>
          <Row label="Prof. (P)">
            <LengthField testId="furn-d" value={f.d} min={0.05} max={10} onCommit={(v) => set((x) => { x.d = v; })} />
          </Row>
          <Row label="Altura (A)">
            <LengthField testId="furn-h" value={f.h} min={0.02} max={5} onCommit={(v) => set((x) => { x.h = v; })} />
          </Row>
        </div>
      </Section>
      <Section title="Posição e rotação">
        <div className="grid grid-cols-2 gap-2">
          <Row label="X (centro)">
            <LengthField value={f.x} min={-1000} max={1000} onCommit={(v) => set((x) => { x.x = v; })} />
          </Row>
          <Row label="Y (centro)">
            <LengthField value={f.y} min={-1000} max={1000} onCommit={(v) => set((x) => { x.y = v; })} />
          </Row>
        </div>
        <Row label="Rotação">
          <div className="flex gap-1.5">
            <div className="flex-1"><NumberField value={f.rotation} suffix="°" step={15} onCommit={(v) => set((x) => { x.rotation = ((v % 360) + 360) % 360; })} /></div>
            <button className="btn-icon" title="-15°" onClick={() => rot(-15)}><RotateCcw size={14} /></button>
            <button className="btn-icon" title="+15°" onClick={() => rot(15)}><RotateCw size={14} /></button>
            <button className="btn-icon text-[10px] w-10" title="+90°" onClick={() => rot(90)}>90°</button>
          </div>
        </Row>
      </Section>
      <Section title="Acabamento">
        <ColorField testId="furn-color" value={f.color} onChange={(c) => set((x) => { x.color = c; }, `fcolor:${id}`)} />
        <Row label="Material">
          <Select<FurnitureFinish> value={f.finish} options={FINISHES} onChange={(v) => set((x) => { x.finish = v; })} />
        </Row>
      </Section>
      <Section title="Ações">
        <div className="flex gap-2">
          <GhostButton onClick={() => { const nid = duplicate(id); if (nid) select({ kind: 'furniture', id: nid }); }}>
            <Copy size={13} /> Duplicar
          </GhostButton>
          <DangerButton onClick={() => { apply((d) => { delete d.furniture[id]; }); select(null); }}>
            <Trash2 size={13} /> Excluir
          </DangerButton>
        </div>
      </Section>
    </>
  );
}

// ---------------------------------------------------------------- Ambiente
function RoomInspector({ id, derived }: { id: string; derived: Derived }) {
  const room = derived.rooms.find((r) => r.key === id)!;
  const fin = useProjectStore((s) => s.project.roomFinishes[id]);
  const apply = useProjectStore((s) => s.apply);
  const current = fin ?? { name: 'Ambiente', floor: 'porcelanato' as FloorType, floorColor: FLOOR_DEFAULT_COLORS.porcelanato, rugs: [] };
  const set = (fn: (x: typeof current) => void, coalesce?: string) =>
    apply((d) => {
      d.roomFinishes[id] ||= JSON.parse(JSON.stringify(current));
      fn(d.roomFinishes[id]);
    }, coalesce ? { coalesce } : undefined);

  return (
    <>
      <Section title="Ambiente">
        <Row label="Nome">
          <input className="field" value={current.name} onChange={(e) => set((x) => { x.name = e.target.value; }, `rname:${id}`)} />
        </Row>
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Área útil" value={`${room.area.toFixed(2)} m²`} />
          <Stat label="Perímetro" value={`${room.perimeter.toFixed(2)} m`} />
        </div>
      </Section>
      <Section title="Revestimento de piso">
        <Select<FloorType>
          value={current.floor}
          options={FLOORS}
          onChange={(v) => set((x) => { x.floor = v; x.floorColor = FLOOR_DEFAULT_COLORS[v]; })}
        />
        <ColorField value={current.floorColor} onChange={(c) => set((x) => { x.floorColor = c; }, `fl:${id}`)} />
      </Section>
      <Section
        title="Tapetes"
        right={
          <button
            className="inline-flex items-center gap-1 text-[11px] text-sky-300 hover:text-sky-200"
            onClick={() => set((x) => { x.rugs.push({ id: nanoid(6), w: 2.0, d: 1.4, color: '#b5654a', dx: 0, dy: 0 }); })}
          >
            <Plus size={12} /> Adicionar
          </button>
        }
      >
        {current.rugs.length === 0 && <p className="text-[11px] text-zinc-500">Nenhum tapete.</p>}
        {current.rugs.map((r, i) => (
          <div key={r.id} className="rounded-md border border-white/10 p-2 flex flex-col gap-2 bg-white/[0.02]">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-zinc-300">Tapete {i + 1}</span>
              <button className="text-zinc-500 hover:text-red-300" onClick={() => set((x) => { x.rugs.splice(i, 1); })}><X size={13} /></button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Row label="Largura"><LengthField value={r.w} min={0.3} max={20} onCommit={(v) => set((x) => { x.rugs[i].w = v; })} /></Row>
              <Row label="Prof."><LengthField value={r.d} min={0.3} max={20} onCommit={(v) => set((x) => { x.rugs[i].d = v; })} /></Row>
              <Row label="Desloc. X"><LengthField value={r.dx} min={-50} max={50} onCommit={(v) => set((x) => { x.rugs[i].dx = v; })} /></Row>
              <Row label="Desloc. Y"><LengthField value={r.dy} min={-50} max={50} onCommit={(v) => set((x) => { x.rugs[i].dy = v; })} /></Row>
            </div>
            <ColorField value={r.color} onChange={(c) => set((x) => { x.rugs[i].color = c; }, `rug:${r.id}`)} />
          </div>
        ))}
      </Section>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-white/5 border border-white/10 px-2 py-1.5">
      <div className="label">{label}</div>
      <div className="text-sm font-semibold text-zinc-100 tabular-nums">{value}</div>
    </div>
  );
}
