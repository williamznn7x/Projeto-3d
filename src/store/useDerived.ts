import { useMemo } from 'react';
import { useProjectStore } from './useProjectStore';
import { allWallGeometry, doorSwing } from '../geometry/walls';
import { detectRooms, wallInteriorSides } from '../geometry/rooms';
import { convexOverlap, furnitureCorners } from '../geometry/collision';
import type { Project } from '../types';

export function computeDerived(project: Project) {
  const geoms = allWallGeometry(project);
  const rooms = detectRooms(project);
  const interior = wallInteriorSides(project, rooms);
  const swings: Record<string, ReturnType<typeof doorSwing>> = {};
  for (const o of Object.values(project.openings)) {
    if (o.kind === 'door' && geoms[o.wallId]) swings[o.id] = doorSwing(geoms[o.wallId], o);
  }
  const collisions: Record<string, boolean> = {};
  for (const f of Object.values(project.furniture)) {
    const poly = furnitureCorners(f);
    collisions[f.id] =
      Object.values(geoms).some((g) => convexOverlap(poly, g.polygon)) ||
      Object.values(swings).some((s) => convexOverlap(poly, s.sector, 0.01));
  }
  const totalArea = rooms.reduce((s, r) => s + r.area, 0);
  return { geoms, rooms, interior, swings, collisions, totalArea };
}

export type Derived = ReturnType<typeof computeDerived>;

export function useDerived(): Derived {
  const project = useProjectStore((s) => s.project);
  return useMemo(() => computeDerived(project), [project]);
}
