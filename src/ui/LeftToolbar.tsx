import { useMemo, useState } from 'react';
import { MousePointer2, PenLine, DoorOpen, AppWindow, Ruler, Search } from 'lucide-react';
import { useUiStore } from '../store/useUiStore';
import { useProjectStore } from '../store/useProjectStore';
import { CATALOG, CATEGORIES, type CatalogItem } from '../data/catalog';
import type { FurnitureCategory, Tool } from '../types';

const TOOLS: { id: Tool; label: string; key: string; icon: React.ReactNode }[] = [
  { id: 'select', label: 'Selecionar / Mover', key: 'V', icon: <MousePointer2 size={17} /> },
  { id: 'wall', label: 'Desenhar parede', key: 'W', icon: <PenLine size={17} /> },
  { id: 'door', label: 'Adicionar porta', key: 'D', icon: <DoorOpen size={17} /> },
  { id: 'window', label: 'Adicionar janela', key: 'J', icon: <AppWindow size={17} /> },
  { id: 'measure', label: 'Régua de medição', key: 'M', icon: <Ruler size={17} /> },
];

const HINTS: Record<Tool, string> = {
  select: 'Clique para selecionar. Arraste o vazio (ou Espaço/botão do meio) para mover a vista. Roda = zoom.',
  wall: 'Clique e arraste, ou clique ponto a ponto. Esc / clique direito / duplo clique encerra. Encaixa em 0°/45°/90°.',
  door: 'Passe sobre uma parede e clique para inserir a porta.',
  window: 'Passe sobre uma parede e clique para inserir a janela.',
  measure: 'Clique no ponto inicial e no ponto final para medir.',
};

export function LeftToolbar() {
  const { tool, setTool } = useUiStore();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<FurnitureCategory | 'Todos'>('Todos');
  const items = useMemo(() => {
    const n = q.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    return CATALOG.filter((c) => (cat === 'Todos' || c.category === cat) &&
      (!n || c.name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(n)));
  }, [q, cat]);

  const insert = (item: CatalogItem) => {
    const ui = useUiStore.getState();
    const s = 100 * ui.zoom;
    const at = { x: Math.round(((ui.viewport.w / 2 - ui.pan.x) / s) * 20) / 20, y: Math.round(((ui.viewport.h / 2 - ui.pan.y) / s) * 20) / 20 };
    const id = useProjectStore.getState().addFurniture(item, at);
    ui.setTool('select');
    ui.select({ kind: 'furniture', id });
  };

  return (
    <aside className="panel absolute left-3 top-16 bottom-12 w-64 flex flex-col z-20 overflow-hidden">
      <div className="p-2 border-b border-white/10">
        <div className="grid grid-cols-5 gap-1">
          {TOOLS.map((t) => (
            <button
              key={t.id}
              data-testid={`tool-${t.id}`}
              title={`${t.label} (${t.key})`}
              onClick={() => setTool(t.id)}
              className={`btn-icon h-10 w-full ${tool === t.id ? 'btn-icon-active' : ''}`}
            >
              {t.icon}
            </button>
          ))}
        </div>
        <p className="mt-2 px-1 text-[10.5px] leading-snug text-zinc-500">
          <span className="text-zinc-300 font-medium">{TOOLS.find((t) => t.id === tool)?.label}.</span> {HINTS[tool]}
        </p>
      </div>

      <div className="px-3 pt-3 pb-2">
        <h3 className="label mb-2">Catálogo de móveis</h3>
        <div className="relative">
          <Search size={13} className="absolute left-2 top-1/2 -translate-y-1/2 text-zinc-500" />
          <input className="field pl-7" placeholder="Buscar móvel…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="flex flex-wrap gap-1 mt-2">
          {(['Todos', ...CATEGORIES] as const).map((c) => (
            <button
              key={c}
              onClick={() => setCat(c)}
              className={`px-2 py-0.5 rounded-full text-[10.5px] border transition ${cat === c ? 'bg-sky-500/20 border-sky-400/40 text-sky-200' : 'border-white/10 text-zinc-400 hover:text-zinc-200'}`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-2 pb-2">
        {items.map((item) => (
          <div
            key={item.type}
            draggable
            onDragStart={(e) => { e.dataTransfer.setData('application/x-furniture', item.type); e.dataTransfer.effectAllowed = 'copy'; }}
            onDoubleClick={() => insert(item)}
            className="group flex items-center gap-3 px-2 py-1.5 rounded-lg hover:bg-white/5 cursor-grab active:cursor-grabbing"
            title="Arraste para a planta ou dê duplo clique"
          >
            <Thumb item={item} />
            <div className="flex-1 min-w-0">
              <div className="text-xs text-zinc-200 truncate">{item.name}</div>
              <div className="text-[10px] text-zinc-500 tabular-nums">
                {Math.round(item.w * 100)} × {Math.round(item.d * 100)} × {Math.round(item.h * 100)} cm
              </div>
            </div>
            <button
              onClick={() => insert(item)}
              className="opacity-0 group-hover:opacity-100 text-[10px] px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-200"
            >
              +
            </button>
          </div>
        ))}
        {!items.length && <p className="text-[11px] text-zinc-500 px-2 py-4">Nenhum item encontrado.</p>}
      </div>
    </aside>
  );
}

function Thumb({ item }: { item: CatalogItem }) {
  const max = Math.max(item.w, item.d);
  const w = (item.w / max) * 26, h = (item.d / max) * 26;
  return (
    <div className="h-9 w-9 shrink-0 grid place-items-center rounded-md bg-zinc-800/80 border border-white/10">
      <div style={{ width: w, height: h, background: item.color }} className="rounded-[3px] border border-black/30" />
    </div>
  );
}
