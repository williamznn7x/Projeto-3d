import { useUiStore } from '../store/useUiStore';
import { useDerived } from '../store/useDerived';
import { useProjectStore } from '../store/useProjectStore';
import { signedArea } from '../geometry/vec';

export function StatusBar() {
  const cursor = useUiStore((s) => s.cursor);
  const zoom = useUiStore((s) => s.zoom);
  const mode = useUiStore((s) => s.mode);
  const { rooms, totalArea, collisions } = useDerived();
  const project = useProjectStore((s) => s.project);
  const built = rooms.reduce((s, r) => s + Math.abs(signedArea(r.axisPolygon)), 0);
  const conflicts = Object.values(collisions).filter(Boolean).length;

  return (
    <footer className="panel absolute left-3 right-3 bottom-3 h-8 flex items-center gap-5 px-4 text-[11px] text-zinc-400 tabular-nums z-30">
      <span data-testid="cursor">
        X <b className="text-zinc-200 font-medium">{cursor ? cursor.x.toFixed(2) : '—'}</b> m · Y{' '}
        <b className="text-zinc-200 font-medium">{cursor ? cursor.y.toFixed(2) : '—'}</b> m
      </span>
      <span>Zoom <b className="text-zinc-200 font-medium">{Math.round(zoom * 100)}%</b> <span className="text-zinc-600">(100 px = 1 m a 100%)</span></span>
      <span className="ml-auto">Ambientes <b className="text-zinc-200 font-medium">{rooms.length}</b></span>
      <span>Paredes <b className="text-zinc-200 font-medium">{Object.keys(project.walls).length}</b></span>
      {conflicts > 0 && <span className="text-red-300">⚠ {conflicts} conflito{conflicts > 1 ? 's' : ''}</span>}
      <span data-testid="total-area">
        Área útil <b className="text-zinc-100 font-semibold">{totalArea.toFixed(2)} m²</b>
      </span>
      <span>Área construída (eixos) <b className="text-zinc-100 font-semibold">{built.toFixed(2)} m²</b></span>
      <span className="text-zinc-600">{mode.toUpperCase()}</span>
    </footer>
  );
}
