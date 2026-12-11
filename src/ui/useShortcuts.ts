import { useEffect } from 'react';
import { useProjectStore } from '../store/useProjectStore';
import { useUiStore } from '../store/useUiStore';
import { fitToContent } from '../utils/view';

export function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA')) return;
      const ps = useProjectStore.getState();
      const ui = useUiStore.getState();
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();

      if (mod && k === 'z') { e.preventDefault(); if (e.shiftKey) ps.redo(); else ps.undo(); return; }
      if (mod && k === 'y') { e.preventDefault(); ps.redo(); return; }
      if (mod && k === 'd' && ui.selection?.kind === 'furniture') {
        e.preventDefault();
        const id = ps.duplicateFurniture(ui.selection.id);
        if (id) ui.select({ kind: 'furniture', id });
        return;
      }
      if (mod) return;

      const sel = ui.selection;
      if ((k === 'delete' || k === 'backspace') && sel) {
        e.preventDefault();
        if (sel.kind === 'wall') ps.removeWall(sel.id);
        if (sel.kind === 'opening') ps.apply((d) => { delete d.openings[sel.id]; });
        if (sel.kind === 'furniture') ps.apply((d) => { delete d.furniture[sel.id]; });
        ui.select(null);
        return;
      }
      if (sel?.kind === 'furniture' && k.startsWith('arrow')) {
        e.preventDefault();
        const step = e.shiftKey ? 0.1 : 0.01;
        const dx = k === 'arrowleft' ? -step : k === 'arrowright' ? step : 0;
        const dy = k === 'arrowup' ? -step : k === 'arrowdown' ? step : 0;
        ps.apply((d) => { const f = d.furniture[sel.id]; f.x += dx; f.y += dy; }, { coalesce: `nudge:${sel.id}` });
        return;
      }
      if (k === 'r' && sel?.kind === 'furniture') {
        ps.apply((d) => { const f = d.furniture[sel.id]; f.rotation = (f.rotation + (e.shiftKey ? 15 : 90)) % 360; });
        return;
      }
      const tools: Record<string, Parameters<typeof ui.setTool>[0]> = { v: 'select', w: 'wall', d: 'door', j: 'window', m: 'measure' };
      if (tools[k]) { ui.setTool(tools[k]); return; }
      if (k === 'g') ps.apply((d) => { d.settings.grid = !d.settings.grid; });
      if (k === 's') ps.apply((d) => { d.settings.snap = !d.settings.snap; });
      if (k === 'f') fitToContent();
      if (k === 'escape') ui.select(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
