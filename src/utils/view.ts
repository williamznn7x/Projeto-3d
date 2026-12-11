import { useProjectStore } from '../store/useProjectStore';
import { useUiStore, BASE_PX_PER_M, clampZoom } from '../store/useUiStore';

/** Enquadra todo o projeto na área útil do viewport (descontando os painéis). */
export function fitToContent() {
  const { project } = useProjectStore.getState();
  const ui = useUiStore.getState();
  const pts = [
    ...Object.values(project.nodes),
    ...Object.values(project.furniture).map((f) => ({ x: f.x, y: f.y })),
  ];
  if (!pts.length) { ui.setView(1.4, { x: ui.viewport.w / 2, y: ui.viewport.h / 2 }); return; }
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const minX = Math.min(...xs) - 1, maxX = Math.max(...xs) + 1;
  const minY = Math.min(...ys) - 1, maxY = Math.max(...ys) + 1;
  const left = 280, right = 300, top = 70, bottom = 50;
  const availW = Math.max(200, ui.viewport.w - left - right);
  const availH = Math.max(200, ui.viewport.h - top - bottom);
  const zoom = clampZoom(Math.min(availW / (maxX - minX), availH / (maxY - minY)) / BASE_PX_PER_M);
  const s = BASE_PX_PER_M * zoom;
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  ui.setView(zoom, { x: left + availW / 2 - cx * s, y: top + availH / 2 - cy * s });
}
