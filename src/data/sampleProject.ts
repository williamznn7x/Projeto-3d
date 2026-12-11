import type { Project, WallFace } from '../types';

const inner: WallFace = { color: '#f2efe8', texture: 'tinta-fosca' };
const outer: WallFace = { color: '#9ea3a8', texture: 'cimento-queimado' };

/**
 * Sala de 4,00 m × 3,50 m (eixos das paredes), com uma porta, uma janela,
 * um sofá e uma mesa de centro. Paredes em sentido horário na tela (y para baixo),
 * portanto o interior fica do lado "left" de cada parede.
 */
export function createSampleProject(): Project {
  const wall = (id: string, a: string, b: string) => ({
    id, a, b, thickness: 0.15, height: 2.8, left: { ...inner }, right: { ...outer },
  });
  return {
    name: 'Sala de Estar — Exemplo',
    nodes: {
      n1: { id: 'n1', x: 0, y: 0 },
      n2: { id: 'n2', x: 4, y: 0 },
      n3: { id: 'n3', x: 4, y: 3.5 },
      n4: { id: 'n4', x: 0, y: 3.5 },
    },
    walls: {
      w1: wall('w1', 'n1', 'n2'), // superior
      w2: wall('w2', 'n2', 'n3'), // direita
      w3: wall('w3', 'n3', 'n4'), // inferior
      w4: wall('w4', 'n4', 'n1'), // esquerda
    },
    openings: {
      o1: {
        id: 'o1', wallId: 'w3', kind: 'door', offset: 0.8, width: 0.8, height: 2.1, sill: 0,
        hinge: 'left', swingSide: 'left', frameColor: '#8b5e3c',
      },
      o2: {
        id: 'o2', wallId: 'w1', kind: 'window', offset: 2.0, width: 1.2, height: 1.2, sill: 1.0,
        hinge: 'left', swingSide: 'left', frameColor: '#e5e7eb',
      },
    },
    furniture: {
      f1: {
        id: 'f1', type: 'sofa', name: 'Sofá 3 lugares', category: 'Sala',
        x: 1.6, y: 2.9, rotation: 180, w: 2.1, d: 0.9, h: 0.85, color: '#6b7a8f', finish: 'tecido',
      },
      f2: {
        id: 'f2', type: 'coffee-table', name: 'Mesa de centro', category: 'Sala',
        x: 1.6, y: 1.8, rotation: 0, w: 1.0, d: 0.6, h: 0.4, color: '#8b5e3c', finish: 'madeira',
      },
    },
    roomFinishes: {},
    settings: { grid: true, snap: true, gridSize: 0.05, showDimensions: true },
  };
}
