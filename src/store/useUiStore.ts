import { create } from 'zustand';
import type Konva from 'konva';
import type { Selection, Tool, Vec2 } from '../types';

export const BASE_PX_PER_M = 100; // 100 px = 1 m com zoom 100%

interface UiState {
  tool: Tool;
  selection: Selection;
  mode: '2d' | '3d';
  /** zoom relativo (1 = 100 px/m) */
  zoom: number;
  pan: Vec2; // posição do stage em px
  cursor: Vec2 | null; // em metros
  stage: Konva.Stage | null;
  viewport: { w: number; h: number };
  lengthAnchor: 'start' | 'center' | 'end';
  keepAngles: boolean;

  setTool: (t: Tool) => void;
  select: (s: Selection) => void;
  setMode: (m: '2d' | '3d') => void;
  setView: (zoom: number, pan: Vec2) => void;
  zoomBy: (factor: number, center?: Vec2) => void;
  setCursor: (c: Vec2 | null) => void;
  setStage: (s: Konva.Stage | null) => void;
  setViewport: (w: number, h: number) => void;
  setLengthAnchor: (a: 'start' | 'center' | 'end') => void;
  setKeepAngles: (b: boolean) => void;
}

export const clampZoom = (z: number) => Math.min(8, Math.max(0.15, z));

export const useUiStore = create<UiState>((set, get) => ({
  tool: 'select',
  selection: null,
  mode: '2d',
  zoom: 1.4,
  pan: { x: 420, y: 160 },
  cursor: null,
  stage: null,
  viewport: { w: 1200, h: 800 },
  lengthAnchor: 'start',
  keepAngles: true,

  setTool: (tool) => set({ tool, selection: tool === 'select' ? get().selection : null }),
  select: (selection) => set({ selection }),
  setMode: (mode) => set({ mode }),
  setView: (zoom, pan) => set({ zoom: clampZoom(zoom), pan }),
  zoomBy: (factor, center) => {
    const { zoom, pan, viewport } = get();
    const c = center ?? { x: viewport.w / 2, y: viewport.h / 2 };
    const nz = clampZoom(zoom * factor);
    const k = nz / zoom;
    set({ zoom: nz, pan: { x: c.x - (c.x - pan.x) * k, y: c.y - (c.y - pan.y) * k } });
  },
  setCursor: (cursor) => set({ cursor }),
  setStage: (stage) => set({ stage }),
  setViewport: (w, h) => set({ viewport: { w, h } }),
  setLengthAnchor: (lengthAnchor) => set({ lengthAnchor }),
  setKeepAngles: (keepAngles) => set({ keepAngles }),
}));
