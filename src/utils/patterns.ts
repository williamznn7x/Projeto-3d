import type { FloorType, WallTexture } from '../types';

/** Gerador pseudoaleatório determinístico para texturas estáveis. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function shade(hex: string, amt: number) {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `rgb(${r},${g},${b})`;
}

export const FLOOR_LABELS: Record<FloorType, string> = {
  porcelanato: 'Porcelanato',
  madeira: 'Madeira (assoalho)',
  vinilico: 'Vinílico',
  cimento: 'Cimento queimado',
  nenhum: 'Sem revestimento',
};

export const FLOOR_DEFAULT_COLORS: Record<FloorType, string> = {
  porcelanato: '#d9d6cf',
  madeira: '#a7774f',
  vinilico: '#b9a58c',
  cimento: '#8f9396',
  nenhum: '#2a2d33',
};

/** Tamanho em metros que o padrão representa (um ladrilho do padrão). */
export const FLOOR_TILE_M: Record<FloorType, number> = {
  porcelanato: 1.2, // 2×2 placas de 60 cm
  madeira: 1.2,
  vinilico: 1.2,
  cimento: 1.0,
  nenhum: 1,
};

const floorCache = new Map<string, HTMLCanvasElement>();

/** Padrão de piso (canvas) com cor base. 256 px ≙ FLOOR_TILE_M metros. */
export function floorPattern(type: FloorType, color: string, size = 256): HTMLCanvasElement {
  const key = `${type}:${color}:${size}`;
  const hit = floorCache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const r = rng(type.length * 977 + size);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, size, size);
  if (type === 'porcelanato') {
    const n = 2, s = size / n;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        ctx.fillStyle = shade(color, Math.round((r() - 0.5) * 10));
        ctx.fillRect(i * s + 1, j * s + 1, s - 2, s - 2);
      }
    ctx.strokeStyle = shade(color, -45);
    ctx.lineWidth = 2;
    for (let i = 0; i <= n; i++) {
      ctx.beginPath(); ctx.moveTo(i * s, 0); ctx.lineTo(i * s, size); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * s); ctx.lineTo(size, i * s); ctx.stroke();
    }
  } else if (type === 'madeira' || type === 'vinilico') {
    const rows = type === 'madeira' ? 8 : 6;
    const h = size / rows;
    for (let i = 0; i < rows; i++) {
      const off = (i % 2) * (size / 2) + (i % 3) * 20;
      for (let k = -1; k < 2; k++) {
        const x = off + k * size;
        ctx.fillStyle = shade(color, Math.round((r() - 0.5) * (type === 'madeira' ? 36 : 16)));
        ctx.fillRect(x, i * h, size, h);
        if (type === 'madeira') {
          ctx.strokeStyle = shade(color, -22);
          ctx.lineWidth = 0.6;
          for (let g = 0; g < 4; g++) {
            const y = i * h + r() * h;
            ctx.beginPath(); ctx.moveTo(x, y);
            ctx.bezierCurveTo(x + size / 3, y + (r() - 0.5) * 4, x + (2 * size) / 3, y + (r() - 0.5) * 4, x + size, y);
            ctx.stroke();
          }
        }
        ctx.strokeStyle = shade(color, -50);
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x, i * h); ctx.lineTo(x, (i + 1) * h); ctx.stroke();
      }
      ctx.strokeStyle = shade(color, -40);
      ctx.beginPath(); ctx.moveTo(0, i * h); ctx.lineTo(size, i * h); ctx.stroke();
    }
  } else if (type === 'cimento') {
    for (let i = 0; i < 2500; i++) {
      ctx.fillStyle = shade(color, Math.round((r() - 0.5) * 30));
      ctx.globalAlpha = 0.25;
      ctx.fillRect(r() * size, r() * size, 2 + r() * 6, 2 + r() * 6);
    }
    ctx.globalAlpha = 1;
  }
  floorCache.set(key, c);
  return c;
}

export const WALL_TEXTURE_LABELS: Record<WallTexture, string> = {
  'tinta-fosca': 'Tinta fosca',
  tijolo: 'Tijolo aparente',
  'cimento-queimado': 'Cimento queimado',
  'papel-de-parede': 'Papel de parede',
};

const wallCache = new Map<string, HTMLCanvasElement>();

/** Textura em tons de cinza/branco (multiplicada pela cor no 3D). 256 px ≙ 1 m. */
export function wallTextureCanvas(tex: WallTexture, size = 256): HTMLCanvasElement {
  const key = `${tex}:${size}`;
  const hit = wallCache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const r = rng(tex.length * 131);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);
  if (tex === 'tijolo') {
    const bh = size / 16, bw = size / 4; // tijolo ≈ 25 × 6 cm
    for (let row = 0; row < 16; row++) {
      const off = (row % 2) * (bw / 2);
      for (let k = -1; k < 5; k++) {
        const v = 200 + Math.round(r() * 40);
        ctx.fillStyle = `rgb(${v},${v - 8},${v - 12})`;
        ctx.fillRect(off + k * bw + 1.5, row * bh + 1.5, bw - 3, bh - 3);
      }
    }
    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = '#8a8580';
    ctx.fillRect(0, 0, size, size);
    ctx.globalCompositeOperation = 'source-over';
  } else if (tex === 'cimento-queimado') {
    for (let i = 0; i < 3000; i++) {
      const v = 200 + Math.round(r() * 55);
      ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
      ctx.fillRect(r() * size, r() * size, 3 + r() * 10, 3 + r() * 10);
    }
  } else if (tex === 'papel-de-parede') {
    ctx.fillStyle = '#ececec';
    for (let x = 0; x < size; x += size / 8) ctx.fillRect(x, 0, size / 16, size);
    ctx.fillStyle = '#d8d8d8';
    for (let y = size / 16; y < size; y += size / 8)
      for (let x = size / 16; x < size; x += size / 8) {
        ctx.beginPath(); ctx.arc(x + ((y / (size / 8)) % 2) * (size / 16), y, 4, 0, Math.PI * 2); ctx.fill();
      }
  }
  wallCache.set(key, c);
  return c;
}
