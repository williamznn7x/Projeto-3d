import { Circle, Ellipse, Line, Rect } from 'react-konva';
import type { Furniture } from '../types';

const SW = 1; // espessura de traço em px (strokeScaleEnabled=false)

/** Desenho em escala de cada móvel, em coordenadas locais centradas (traseira em -y). */
export function FurnitureDetails({ f, stroke }: { f: Furniture; stroke: string }) {
  const { w, d } = f;
  const x0 = -w / 2, y0 = -d / 2;
  const common = { stroke, strokeWidth: SW, strokeScaleEnabled: false, listening: false } as const;
  const soft = { ...common, opacity: 0.7 };
  switch (f.type) {
    case 'sofa':
    case 'sofa2':
    case 'armchair': {
      const back = Math.min(0.22, d * 0.25);
      const arm = Math.min(0.18, w * 0.12);
      const seats = f.type === 'sofa' ? 3 : f.type === 'sofa2' ? 2 : 1;
      const sw = (w - 2 * arm) / seats;
      return (
        <>
          <Rect x={x0} y={y0} width={w} height={back} cornerRadius={0.04} {...common} fill="rgba(0,0,0,0.12)" />
          <Rect x={x0} y={y0} width={arm} height={d} cornerRadius={0.04} {...common} fill="rgba(0,0,0,0.12)" />
          <Rect x={-x0 - arm} y={y0} width={arm} height={d} cornerRadius={0.04} {...common} fill="rgba(0,0,0,0.12)" />
          {Array.from({ length: seats }).map((_, i) => (
            <Rect key={i} x={x0 + arm + i * sw + 0.01} y={y0 + back + 0.01} width={sw - 0.02} height={d - back - 0.03} cornerRadius={0.05} {...soft} />
          ))}
        </>
      );
    }
    case 'bed-double':
    case 'bed-single': {
      const pillows = f.type === 'bed-double' ? 2 : 1;
      const pw = (w - 0.1 * (pillows + 1)) / pillows;
      return (
        <>
          <Rect x={x0} y={y0} width={w} height={0.06} {...common} fill="rgba(0,0,0,0.2)" />
          {Array.from({ length: pillows }).map((_, i) => (
            <Rect key={i} x={x0 + 0.1 + i * (pw + 0.1)} y={y0 + 0.12} width={pw} height={0.32} cornerRadius={0.06} {...soft} fill="rgba(255,255,255,0.35)" />
          ))}
          <Rect x={x0 + 0.02} y={y0 + d * 0.32} width={w - 0.04} height={d * 0.66} cornerRadius={0.03} {...soft} fill="rgba(0,0,0,0.08)" />
          <Line points={[x0 + 0.02, y0 + d * 0.42, -x0 - 0.02, y0 + d * 0.42]} {...soft} />
        </>
      );
    }
    case 'coffee-table':
    case 'nightstand':
      return <Rect x={x0 + 0.04} y={y0 + 0.04} width={w - 0.08} height={d - 0.08} {...soft} cornerRadius={0.02} />;
    case 'tv-rack':
      return (
        <>
          <Line points={[x0 + w * 0.15, y0 + 0.08, -x0 - w * 0.15, y0 + 0.08]} stroke="#111" strokeWidth={3} strokeScaleEnabled={false} listening={false} />
          <Line points={[0, y0, 0, -y0]} {...soft} />
        </>
      );
    case 'wardrobe':
      return (
        <>
          <Line points={[x0, y0 + d * 0.5, -x0, y0 + d * 0.5]} {...soft} dash={[4, 3]} />
          {[1, 2].map((i) => <Line key={i} points={[x0 + (w * i) / 3, y0, x0 + (w * i) / 3, -y0]} {...soft} />)}
        </>
      );
    case 'fridge':
      return (
        <>
          <Line points={[x0, y0 + 0.08, -x0, y0 + 0.08]} {...soft} />
          <Line points={[x0 + 0.06, -y0 - 0.04, -x0 - 0.06, -y0 - 0.04]} {...common} strokeWidth={2.5} />
        </>
      );
    case 'stove':
      return (
        <>
          {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sy], i) => (
            <Circle key={i} x={(sx * w) / 4.2} y={(sy * d) / 4.2} radius={Math.min(w, d) * 0.14} {...common} />
          ))}
        </>
      );
    case 'counter': {
      const sx = Math.min(0.5, w * 0.3);
      return (
        <>
          <Rect x={-sx / 2} y={y0 + 0.08} width={sx} height={d - 0.16} cornerRadius={0.04} {...common} fill="rgba(0,0,0,0.12)" />
          <Circle x={0} y={y0 + 0.05} radius={0.025} {...common} />
        </>
      );
    }
    case 'dining-table': {
      const cw = 0.42;
      const chairs = [
        [-w / 4, y0 - 0.25], [w / 4, y0 - 0.25], [-w / 4, -y0 + 0.05], [w / 4, -y0 + 0.05],
      ];
      return (
        <>
          {chairs.map(([cx, cy], i) => (
            <Rect key={i} x={cx - cw / 2} y={cy} width={cw} height={0.2} cornerRadius={0.04} {...soft} dash={[3, 2]} />
          ))}
          <Rect x={x0 + 0.03} y={y0 + 0.03} width={w - 0.06} height={d - 0.06} {...soft} />
        </>
      );
    }
    case 'toilet':
      return (
        <>
          <Rect x={x0} y={y0} width={w} height={d * 0.28} cornerRadius={0.03} {...common} fill="rgba(0,0,0,0.06)" />
          <Ellipse x={0} y={y0 + d * 0.62} radiusX={w * 0.42} radiusY={d * 0.34} {...common} />
        </>
      );
    case 'sink':
      return <Ellipse x={0} y={0.02} radiusX={w * 0.34} radiusY={d * 0.3} {...common} />;
    case 'shower':
      return (
        <>
          <Line points={[x0, y0, -x0, -y0]} {...soft} />
          <Line points={[-x0, y0, x0, -y0]} {...soft} />
          <Circle radius={0.04} {...common} />
        </>
      );
    case 'desk':
      return <Line points={[x0 + w * 0.65, y0, x0 + w * 0.65, -y0]} {...soft} />;
    case 'chair':
      return <Rect x={x0} y={y0} width={w} height={d * 0.22} cornerRadius={0.03} {...common} fill="rgba(0,0,0,0.15)" />;
    case 'bookshelf':
      return (
        <>
          {[1, 2, 3].map((i) => <Line key={i} points={[x0 + (w * i) / 4, y0, x0 + (w * i) / 4, -y0]} {...soft} />)}
        </>
      );
    default:
      return (
        <>
          <Line points={[x0, y0, -x0, -y0]} {...soft} />
          <Line points={[-x0, y0, x0, -y0]} {...soft} />
        </>
      );
  }
}

export function darken(hex: string, amt = -60) {
  const n = parseInt(hex.replace('#', ''), 16);
  const c = (v: number) => Math.max(0, Math.min(255, v + amt));
  return `rgb(${c((n >> 16) & 255)},${c((n >> 8) & 255)},${c(n & 255)})`;
}
