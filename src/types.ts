// Todas as medidas internas estão em METROS. Ângulos de móveis em graus.

export type Vec2 = { x: number; y: number };

export type WallTexture = 'tinta-fosca' | 'tijolo' | 'cimento-queimado' | 'papel-de-parede';

export interface WallFace {
  color: string;
  texture: WallTexture;
}

export interface WallNode {
  id: string;
  x: number;
  y: number;
}

export interface Wall {
  id: string;
  a: string; // id do nó inicial
  b: string; // id do nó final
  thickness: number;
  height: number;
  /** Face à esquerda do vetor a→b (normal (-dy, dx)) */
  left: WallFace;
  /** Face à direita do vetor a→b */
  right: WallFace;
}

export type OpeningKind = 'door' | 'window';

export interface Opening {
  id: string;
  wallId: string;
  kind: OpeningKind;
  /** distância do nó "a" até o centro da abertura, ao longo da parede */
  offset: number;
  width: number;
  height: number;
  sill: number;
  hinge: 'left' | 'right';
  /** 'left' / 'right' = lado da parede (relativo a a→b) para onde a folha abre */
  swingSide: 'left' | 'right';
  frameColor: string;
}

export type FurnitureFinish = 'madeira' | 'tecido' | 'metal' | 'laca' | 'ceramica';

export type FurnitureCategory = 'Sala' | 'Quarto' | 'Cozinha' | 'Banheiro' | 'Escritório';

export interface Furniture {
  id: string;
  type: string;
  name: string;
  category: FurnitureCategory;
  x: number; // centro
  y: number;
  rotation: number; // graus
  w: number; // largura (eixo x local)
  d: number; // profundidade (eixo y local)
  h: number; // altura
  color: string;
  finish: FurnitureFinish;
}

export type FloorType = 'porcelanato' | 'madeira' | 'vinilico' | 'cimento' | 'nenhum';

export interface Rug {
  id: string;
  w: number;
  d: number;
  color: string;
  /** deslocamento a partir do centróide do cômodo */
  dx: number;
  dy: number;
}

export interface RoomFinish {
  name: string;
  floor: FloorType;
  floorColor: string;
  rugs: Rug[];
}

export interface Settings {
  grid: boolean;
  snap: boolean;
  gridSize: number; // m
  showDimensions: boolean;
}

export interface Project {
  name: string;
  nodes: Record<string, WallNode>;
  walls: Record<string, Wall>;
  openings: Record<string, Opening>;
  furniture: Record<string, Furniture>;
  /** chave = ids de nós do cômodo ordenados e unidos por '|' */
  roomFinishes: Record<string, RoomFinish>;
  settings: Settings;
}

export type Selection =
  | { kind: 'wall'; id: string }
  | { kind: 'opening'; id: string }
  | { kind: 'furniture'; id: string }
  | { kind: 'room'; id: string }
  | { kind: 'node'; id: string }
  | null;

export type Tool = 'select' | 'wall' | 'door' | 'window' | 'measure';

export interface Room {
  key: string;
  nodeIds: string[];
  /** polígono pelos eixos das paredes (CCW) */
  axisPolygon: Vec2[];
  /** polígono interno (faces internas das paredes) */
  innerPolygon: Vec2[];
  area: number; // m² interna
  perimeter: number; // m interno
  centroid: Vec2;
}
