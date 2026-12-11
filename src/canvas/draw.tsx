import { Group, Line, Rect, Text } from 'react-konva';
import type { Vec2 } from '../types';
import { add, mul, sub, norm, perp, len, deg } from '../geometry/vec';

/** Rótulo em coordenadas de mundo, com tamanho constante na tela. px = metros por pixel. */
export function WorldLabel({
  at, text, px, angle = 0, size = 11, color = '#e4e4e7', bg = 'rgba(9,9,11,0.78)', bold = false,
}: {
  at: Vec2; text: string; px: number; angle?: number; size?: number; color?: string; bg?: string | null; bold?: boolean;
}) {
  let a = angle;
  if (a > 90) a -= 180;
  if (a < -90) a += 180;
  const fs = size * px;
  const lines = text.split('\n');
  const w = Math.max(...lines.map((l) => l.length)) * fs * 0.6 + 8 * px;
  const h = fs * 1.25 * lines.length + 4 * px;
  return (
    <Group x={at.x} y={at.y} rotation={a} listening={false}>
      {bg && <Rect x={-w / 2} y={-h / 2} width={w} height={h} fill={bg} cornerRadius={3 * px} />}
      <Text
        x={-w / 2} y={-h / 2 + 2 * px} width={w} align="center" text={text} fontSize={fs}
        lineHeight={1.25} fontStyle={bold ? 'bold' : 'normal'} fill={color} fontFamily="Inter, system-ui, sans-serif"
      />
    </Group>
  );
}

/** Linha de cota com linhas de chamada, marcas a 45° e rótulo. */
export function DimLine({
  p1, p2, side, offset, label, px, color = '#7dd3fc',
}: {
  p1: Vec2; p2: Vec2; side: Vec2; offset: number; label: string; px: number; color?: string;
}) {
  const d = sub(p2, p1);
  if (len(d) < 1e-4) return null;
  const n = norm(side);
  const q1 = add(p1, mul(n, offset)), q2 = add(p2, mul(n, offset));
  const ext = mul(n, 4 * px);
  const u = norm(d);
  const tick = mul(norm(add(u, n)), 5 * px);
  const mid = mul(add(q1, q2), 0.5);
  const angle = deg(Math.atan2(d.y, d.x));
  return (
    <Group listening={false}>
      <Line points={[p1.x, p1.y, q1.x + ext.x, q1.y + ext.y]} stroke={color} strokeWidth={0.75} opacity={0.5} strokeScaleEnabled={false} />
      <Line points={[p2.x, p2.y, q2.x + ext.x, q2.y + ext.y]} stroke={color} strokeWidth={0.75} opacity={0.5} strokeScaleEnabled={false} />
      <Line points={[q1.x, q1.y, q2.x, q2.y]} stroke={color} strokeWidth={1} strokeScaleEnabled={false} />
      <Line points={[q1.x - tick.x, q1.y - tick.y, q1.x + tick.x, q1.y + tick.y]} stroke={color} strokeWidth={1.4} strokeScaleEnabled={false} />
      <Line points={[q2.x - tick.x, q2.y - tick.y, q2.x + tick.x, q2.y + tick.y]} stroke={color} strokeWidth={1.4} strokeScaleEnabled={false} />
      <WorldLabel at={mid} text={label} px={px} angle={angle} size={10.5} color={color} />
    </Group>
  );
}

export const flat = (pts: Vec2[]) => pts.flatMap((p) => [p.x, p.y]);
export const leftOf = (d: Vec2) => perp(norm(d));
