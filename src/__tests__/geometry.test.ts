import { describe, it, expect } from 'vitest';
import { createSampleProject } from '../data/sampleProject';
import { detectRooms, wallInteriorSides } from '../geometry/rooms';
import { allWallGeometry, doorSwing } from '../geometry/walls';
import { convexOverlap, furnitureCorners } from '../geometry/collision';

describe('geometria', () => {
  it('detecta o cômodo de exemplo com área interna correta', () => {
    const p = createSampleProject();
    const rooms = detectRooms(p);
    expect(rooms).toHaveLength(1);
    expect(rooms[0].area).toBeCloseTo(3.85 * 3.35, 4);
    expect(rooms[0].perimeter).toBeCloseTo(2 * (3.85 + 3.35), 4);
  });

  it('identifica o lado interno das paredes', () => {
    const p = createSampleProject();
    const sides = wallInteriorSides(p, detectRooms(p));
    expect(sides.w1).toEqual({ left: true, right: false });
  });

  it('calcula miter nos cantos', () => {
    const p = createSampleProject();
    const g = allWallGeometry(p).w1;
    // face externa (right, y<0) vai de -0.075 a 4.075
    expect(g.rightA.x).toBeCloseTo(-0.075); expect(g.rightA.y).toBeCloseTo(-0.075);
    expect(g.rightB.x).toBeCloseTo(4.075);
    expect(g.leftA.x).toBeCloseTo(0.075); expect(g.leftA.y).toBeCloseTo(0.075);
  });

  it('divide em dois cômodos ao adicionar parede central', () => {
    const p = createSampleProject();
    p.nodes.n5 = { id: 'n5', x: 2, y: 0 };
    p.nodes.n6 = { id: 'n6', x: 2, y: 3.5 };
    p.walls.w1.b = 'n5';
    p.walls.w1b = { ...p.walls.w1, id: 'w1b', a: 'n5', b: 'n2' };
    p.walls.w3.b = 'n6';
    p.walls.w3b = { ...p.walls.w3, id: 'w3b', a: 'n6', b: 'n4' };
    p.walls.w5 = { ...p.walls.w2, id: 'w5', a: 'n5', b: 'n6' };
    expect(detectRooms(p)).toHaveLength(2);
  });

  it('detecta colisão do sofá com a parede e com o giro da porta', () => {
    const p = createSampleProject();
    const g = allWallGeometry(p);
    const sofa = { ...p.furniture.f1 };
    expect(Object.values(g).some((w) => convexOverlap(furnitureCorners(sofa), w.polygon))).toBe(false);
    sofa.y = 3.3;
    expect(convexOverlap(furnitureCorners(sofa), g.w3.polygon)).toBe(true);
    const sw = doorSwing(g.w3, p.openings.o1);
    expect(sw.sector.every((pt) => pt.y <= 3.4251)).toBe(true);
    sofa.y = 3.0; sofa.x = 3.0;
    expect(convexOverlap(furnitureCorners(sofa), sw.sector)).toBe(true);
  });
});
