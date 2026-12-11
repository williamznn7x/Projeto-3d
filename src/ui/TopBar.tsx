import { useState } from 'react';
import {
  Undo2, Redo2, Grid3x3, Magnet, ZoomIn, ZoomOut, Download, Image, Upload, Ruler, Box, Layers, RefreshCcw, FilePlus2, Maximize,
} from 'lucide-react';
import { useProjectStore } from '../store/useProjectStore';
import { useUiStore } from '../store/useUiStore';
import { exportJSON, exportPNG, importJSON } from '../utils/export';
import { fitToContent } from '../utils/view';

export function TopBar() {
  const project = useProjectStore((s) => s.project);
  const canUndo = useProjectStore((s) => s.past.length > 0);
  const canRedo = useProjectStore((s) => s.future.length > 0);
  const { undo, redo, apply, load, resetSample, clearAll } = useProjectStore.getState();
  const { mode, setMode, zoomBy, stage, zoom } = useUiStore();
  const [menu, setMenu] = useState(false);
  const s = project.settings;

  const toggle = (k: 'grid' | 'snap' | 'showDimensions') => apply((d) => { d.settings[k] = !d.settings[k]; });

  return (
    <header className="panel absolute left-3 right-3 top-3 h-12 flex items-center gap-2 px-3 z-30">
      <div className="flex items-center gap-2 min-w-0">
        <div className="h-7 w-7 rounded-lg bg-gradient-to-br from-sky-400 to-indigo-500 grid place-items-center text-[11px] font-black text-zinc-950">P3</div>
        <input
          data-testid="project-name"
          className="bg-transparent text-sm font-medium text-zinc-100 outline-none border-b border-transparent focus:border-sky-400/60 w-56 truncate"
          value={project.name}
          onChange={(e) => apply((d) => { d.name = e.target.value; }, { coalesce: 'name' })}
        />
      </div>

      <div className="mx-auto flex items-center gap-1 p-0.5 rounded-lg bg-zinc-800/80 border border-white/10">
        <button data-testid="mode-2d" className={`seg flex items-center gap-1.5 px-3 whitespace-nowrap ${mode === '2d' ? 'seg-active' : ''}`} onClick={() => setMode('2d')}>
          <Layers size={13} /> 2D Planta
        </button>
        <button data-testid="mode-3d" className={`seg flex items-center gap-1.5 px-3 whitespace-nowrap ${mode === '3d' ? 'seg-active' : ''}`} onClick={() => setMode('3d')}>
          <Box size={13} /> 3D Perspectiva
        </button>
      </div>

      <div className="flex items-center gap-0.5">
        <button data-testid="undo" className="btn-icon" title="Desfazer (Ctrl+Z)" disabled={!canUndo} onClick={undo}><Undo2 size={16} /></button>
        <button data-testid="redo" className="btn-icon" title="Refazer (Ctrl+Shift+Z)" disabled={!canRedo} onClick={redo}><Redo2 size={16} /></button>
        <Divider />
        <button className={`btn-icon ${s.grid ? 'btn-icon-active' : ''}`} title="Grade (G)" onClick={() => toggle('grid')}><Grid3x3 size={16} /></button>
        <button className={`btn-icon ${s.snap ? 'btn-icon-active' : ''}`} title="Encaixe magnético (S)" onClick={() => toggle('snap')}><Magnet size={16} /></button>
        <button className={`btn-icon ${s.showDimensions ? 'btn-icon-active' : ''}`} title="Cotas" onClick={() => toggle('showDimensions')}><Ruler size={16} /></button>
        <select
          title="Passo da grade"
          className="h-8 bg-transparent text-[11px] text-zinc-300 outline-none rounded-md hover:bg-white/10 px-1"
          value={s.gridSize}
          onChange={(e) => apply((d) => { d.settings.gridSize = parseFloat(e.target.value); })}
        >
          {[0.01, 0.05, 0.1, 0.25, 0.5].map((g) => <option key={g} value={g} className="bg-zinc-900">{g * 100} cm</option>)}
        </select>
        <Divider />
        <button className="btn-icon" title="Diminuir zoom" onClick={() => zoomBy(1 / 1.2)} disabled={mode === '3d'}><ZoomOut size={16} /></button>
        <span className="w-11 text-center text-[11px] tabular-nums text-zinc-400">{Math.round(zoom * 100)}%</span>
        <button className="btn-icon" title="Aumentar zoom" onClick={() => zoomBy(1.2)} disabled={mode === '3d'}><ZoomIn size={16} /></button>
        <button className="btn-icon" title="Enquadrar projeto (F)" onClick={() => fitToContent()} disabled={mode === '3d'}><Maximize size={15} /></button>
        <Divider />
        <div className="relative">
          <button className="btn-icon w-auto px-2 gap-1.5 text-[11px]" onClick={() => setMenu((m) => !m)} title="Exportar / importar">
            <Download size={15} /> Exportar
          </button>
          {menu && (
            <div className="panel absolute right-0 top-10 w-52 p-1 text-xs" onMouseLeave={() => setMenu(false)}>
              <MenuItem icon={<Download size={14} />} onClick={() => { exportJSON(project); setMenu(false); }}>Projeto (.json)</MenuItem>
              <MenuItem
                icon={<Image size={14} />}
                disabled={mode !== '2d' || !stage}
                onClick={() => { if (stage) exportPNG(stage, project.name); setMenu(false); }}
              >
                Planta 2D (.png)
              </MenuItem>
              <div className="my-1 border-t border-white/10" />
              <MenuItem icon={<Upload size={14} />} onClick={async () => { setMenu(false); try { load(await importJSON()); } catch (e) { alert(`Falha ao importar: ${(e as Error).message}`); } }}>Importar .json</MenuItem>
              <MenuItem icon={<RefreshCcw size={14} />} onClick={() => { resetSample(); setMenu(false); setTimeout(fitToContent); }}>Restaurar exemplo</MenuItem>
              <MenuItem icon={<FilePlus2 size={14} />} onClick={() => { clearAll(); setMenu(false); }}>Novo projeto vazio</MenuItem>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

function Divider() {
  return <div className="mx-1 h-5 w-px bg-white/10" />;
}

function MenuItem({ icon, children, onClick, disabled }: { icon: React.ReactNode; children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button disabled={disabled} onClick={onClick} className="w-full flex items-center gap-2 px-2.5 py-2 rounded-md text-zinc-200 hover:bg-white/10 disabled:opacity-40">
      <span className="text-zinc-400">{icon}</span>
      {children}
    </button>
  );
}
