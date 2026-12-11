import type Konva from 'konva';
import type { Project } from '../types';

function download(url: string, filename: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'projeto';

export function exportJSON(p: Project) {
  const blob = new Blob([JSON.stringify(p, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  download(url, `${slug(p.name)}.json`);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Exporta a área visível do stage com fundo escuro. */
export function exportPNG(stage: Konva.Stage, name: string, bg = '#0c0d10') {
  const ratio = 2;
  const src = stage.toCanvas({ pixelRatio: ratio });
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(src, 0, 0);
  download(c.toDataURL('image/png'), `${slug(name)}.png`);
}

export function importJSON(): Promise<Project> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return reject(new Error('Nenhum arquivo'));
      try {
        const p = JSON.parse(await file.text()) as Project;
        if (!p.nodes || !p.walls) throw new Error('Arquivo inválido');
        p.openings ||= {};
        p.furniture ||= {};
        p.roomFinishes ||= {};
        p.settings ||= { grid: true, snap: true, gridSize: 0.05, showDimensions: true };
        resolve(p);
      } catch (e) {
        reject(e);
      }
    };
    input.click();
  });
}
