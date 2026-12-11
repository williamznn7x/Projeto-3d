import type { FurnitureCategory, FurnitureFinish } from '../types';

export interface CatalogItem {
  type: string;
  name: string;
  category: FurnitureCategory;
  w: number; d: number; h: number; // metros
  color: string;
  finish: FurnitureFinish;
}

export const CATEGORIES: FurnitureCategory[] = ['Sala', 'Quarto', 'Cozinha', 'Banheiro', 'Escritório'];

export const CATALOG: CatalogItem[] = [
  { type: 'sofa', name: 'Sofá 3 lugares', category: 'Sala', w: 2.1, d: 0.9, h: 0.85, color: '#6b7a8f', finish: 'tecido' },
  { type: 'sofa2', name: 'Sofá 2 lugares', category: 'Sala', w: 1.6, d: 0.9, h: 0.85, color: '#7d8b6a', finish: 'tecido' },
  { type: 'armchair', name: 'Poltrona', category: 'Sala', w: 0.8, d: 0.8, h: 0.9, color: '#b07d5b', finish: 'tecido' },
  { type: 'coffee-table', name: 'Mesa de centro', category: 'Sala', w: 1.0, d: 0.6, h: 0.4, color: '#8b5e3c', finish: 'madeira' },
  { type: 'tv-rack', name: 'Rack de TV', category: 'Sala', w: 1.8, d: 0.45, h: 0.55, color: '#5a4636', finish: 'madeira' },
  { type: 'bed-double', name: 'Cama casal', category: 'Quarto', w: 1.38, d: 1.88, h: 0.5, color: '#c9b8a3', finish: 'tecido' },
  { type: 'bed-single', name: 'Cama solteiro', category: 'Quarto', w: 0.88, d: 1.88, h: 0.5, color: '#a9b8c9', finish: 'tecido' },
  { type: 'nightstand', name: 'Criado-mudo', category: 'Quarto', w: 0.45, d: 0.4, h: 0.55, color: '#8b5e3c', finish: 'madeira' },
  { type: 'wardrobe', name: 'Guarda-roupa', category: 'Quarto', w: 1.8, d: 0.6, h: 2.2, color: '#d8cfc4', finish: 'laca' },
  { type: 'fridge', name: 'Geladeira', category: 'Cozinha', w: 0.7, d: 0.7, h: 1.8, color: '#cfd4d8', finish: 'metal' },
  { type: 'stove', name: 'Fogão 4 bocas', category: 'Cozinha', w: 0.6, d: 0.6, h: 0.9, color: '#9aa1a8', finish: 'metal' },
  { type: 'counter', name: 'Bancada com pia', category: 'Cozinha', w: 1.8, d: 0.6, h: 0.9, color: '#e5e1da', finish: 'ceramica' },
  { type: 'dining-table', name: 'Mesa de jantar 4 lug.', category: 'Cozinha', w: 1.2, d: 0.8, h: 0.75, color: '#8b5e3c', finish: 'madeira' },
  { type: 'toilet', name: 'Vaso sanitário', category: 'Banheiro', w: 0.4, d: 0.65, h: 0.4, color: '#f1f1f1', finish: 'ceramica' },
  { type: 'sink', name: 'Lavatório', category: 'Banheiro', w: 0.6, d: 0.45, h: 0.85, color: '#f1f1f1', finish: 'ceramica' },
  { type: 'shower', name: 'Box de banho', category: 'Banheiro', w: 0.9, d: 0.9, h: 2.0, color: '#9fc6d9', finish: 'metal' },
  { type: 'desk', name: 'Escrivaninha', category: 'Escritório', w: 1.2, d: 0.6, h: 0.75, color: '#a0785a', finish: 'madeira' },
  { type: 'chair', name: 'Cadeira', category: 'Escritório', w: 0.5, d: 0.5, h: 0.9, color: '#3d3d45', finish: 'tecido' },
  { type: 'bookshelf', name: 'Estante', category: 'Escritório', w: 0.9, d: 0.35, h: 1.9, color: '#8b5e3c', finish: 'madeira' },
];

export const FINISHES: { id: FurnitureFinish; label: string }[] = [
  { id: 'madeira', label: 'Madeira' },
  { id: 'tecido', label: 'Tecido' },
  { id: 'metal', label: 'Metal' },
  { id: 'laca', label: 'Laca' },
  { id: 'ceramica', label: 'Cerâmica' },
];

export const PALETTE = [
  '#f5f3ef', '#e8e2d6', '#d9d4cc', '#bfc5c9', '#8c9399', '#4b5056', '#2b2e33',
  '#c8a27a', '#8b5e3c', '#5a4636', '#b5654a', '#d4a373', '#a3b18a', '#6b8f71',
  '#7da1c4', '#3f6e9a', '#c9b8e0', '#e6a8a8', '#e9c46a', '#264653',
];
