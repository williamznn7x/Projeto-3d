import { useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { useProjectStore } from '../store/useProjectStore';
import { useDerived } from '../store/useDerived';
import type { WallGeom } from '../geometry/walls';
import type { Furniture, Opening, WallFace } from '../types';
import { add, mul, rad } from '../geometry/vec';
import { floorPattern, FLOOR_DEFAULT_COLORS, FLOOR_TILE_M, wallTextureCanvas } from '../utils/patterns';

// ---------------------------------------------------------------- texturas
const texCache = new Map<string, THREE.CanvasTexture>();
function canvasTex(key: string, make: () => HTMLCanvasElement, repeat: number) {
  const k = `${key}:${repeat}`;
  let t = texCache.get(k);
  if (!t) {
    t = new THREE.CanvasTexture(make());
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    texCache.set(k, t);
  }
  return t;
}

function faceMaterial(face: WallFace) {
  const map = face.texture === 'tinta-fosca' ? null : canvasTex(face.texture, () => wallTextureCanvas(face.texture), 1);
  return new THREE.MeshStandardMaterial({
    color: face.color,
    map,
    roughness: face.texture === 'cimento-queimado' ? 0.6 : 0.9,
    side: THREE.DoubleSide,
  });
}

// ---------------------------------------------------------------- paredes
/**
 * Gera um trecho de parede entre s0 e s1 (m ao longo do eixo) e alturas y0..y1,
 * com grupos de material: 0 = face esquerda, 1 = face direita, 2 = topo/base/cabeceiras.
 */
function wallPiece(g: WallGeom, s0: number, s1: number, y0: number, y1: number) {
  const t = g.wall.thickness / 2;
  const at = (s: number, side: 1 | -1) => add(add(g.a, mul(g.dir, s)), mul(g.normal, side * t));
  const lA = s0 <= 1e-6 ? g.leftA : at(s0, 1);
  const lB = s1 >= g.length - 1e-6 ? g.leftB : at(s1, 1);
  const rA = s0 <= 1e-6 ? g.rightA : at(s0, -1);
  const rB = s1 >= g.length - 1e-6 ? g.rightB : at(s1, -1);

  const pos: number[] = [], uv: number[] = [];
  const geo = new THREE.BufferGeometry();
  let idx = 0;
  const quad = (p: THREE.Vector3[], u: number[][], group: number) => {
    const order = [0, 1, 2, 0, 2, 3];
    for (const i of order) { pos.push(p[i].x, p[i].y, p[i].z); uv.push(u[i][0], u[i][1]); }
    geo.addGroup(idx, 6, group);
    idx += 6;
  };
  const V = (p: { x: number; y: number }, y: number) => new THREE.Vector3(p.x, y, p.y);
  const along = (p: { x: number; y: number }) => (p.x - g.a.x) * g.dir.x + (p.y - g.a.y) * g.dir.y;
  // faces laterais (UV em metros: u = distância ao longo da parede, v = altura)
  quad([V(lA, y0), V(lB, y0), V(lB, y1), V(lA, y1)], [[along(lA), y0], [along(lB), y0], [along(lB), y1], [along(lA), y1]], 0);
  quad([V(rA, y0), V(rB, y0), V(rB, y1), V(rA, y1)], [[along(rA), y0], [along(rB), y0], [along(rB), y1], [along(rA), y1]], 1);
  const zero = [[0, 0], [1, 0], [1, 1], [0, 1]];
  quad([V(rA, y1), V(rB, y1), V(lB, y1), V(lA, y1)], zero, 2); // topo
  quad([V(rA, y0), V(rB, y0), V(lB, y0), V(lA, y0)], zero, 2); // base
  quad([V(rA, y0), V(lA, y0), V(lA, y1), V(rA, y1)], zero, 2); // cabeceira inicial
  quad([V(rB, y0), V(lB, y0), V(lB, y1), V(rB, y1)], zero, 2); // cabeceira final
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

const capMaterial = new THREE.MeshStandardMaterial({ color: '#3f3f46', roughness: 1, side: THREE.DoubleSide });

function Wall3D({ g, openings }: { g: WallGeom; openings: Opening[] }) {
  const { wall } = g;
  const pieces = useMemo(() => {
    const H = wall.height;
    const sorted = [...openings].sort((a, b) => a.offset - b.offset);
    const out: THREE.BufferGeometry[] = [];
    let cur = 0;
    for (const o of sorted) {
      const s0 = Math.max(cur, o.offset - o.width / 2), s1 = Math.min(g.length, o.offset + o.width / 2);
      if (s0 > cur + 1e-4) out.push(wallPiece(g, cur, s0, 0, H));
      const sill = o.kind === 'window' ? o.sill : 0;
      const top = Math.min(H, sill + o.height);
      if (sill > 1e-4) out.push(wallPiece(g, s0, s1, 0, sill));
      if (top < H - 1e-4) out.push(wallPiece(g, s0, s1, top, H));
      cur = Math.max(cur, s1);
    }
    if (cur < g.length - 1e-4) out.push(wallPiece(g, cur, g.length, 0, H));
    return out;
  }, [g, openings, wall.height]);

  const mats = useMemo(() => [faceMaterial(wall.left), faceMaterial(wall.right), capMaterial], [wall.left, wall.right]);

  return (
    <group>
      {pieces.map((geo, i) => <mesh key={i} geometry={geo} material={mats} castShadow receiveShadow />)}
      {openings.map((o) => <Opening3D key={o.id} g={g} o={o} />)}
    </group>
  );
}

function Opening3D({ g, o }: { g: WallGeom; o: Opening }) {
  const c = add(g.a, mul(g.dir, o.offset));
  const angle = -Math.atan2(g.dir.y, g.dir.x);
  const t = g.wall.thickness;
  if (o.kind === 'window') {
    const y = o.sill + o.height / 2;
    const f = 0.05;
    return (
      <group position={[c.x, y, c.y]} rotation={[0, angle, 0]}>
        <mesh><boxGeometry args={[o.width - 2 * f, o.height - 2 * f, 0.01]} /><meshPhysicalMaterial color="#9fd3ff" transparent opacity={0.28} roughness={0.05} /></mesh>
        {[[0, o.height / 2 - f / 2, o.width, f], [0, -o.height / 2 + f / 2, o.width, f]].map(([x, yy, w, h], i) => (
          <mesh key={`h${i}`} position={[x, yy, 0]}><boxGeometry args={[w, h, t * 0.6]} /><meshStandardMaterial color={o.frameColor} /></mesh>
        ))}
        {[-1, 0, 1].map((k) => (
          <mesh key={`v${k}`} position={[(k * (o.width - f)) / 2, 0, 0]}><boxGeometry args={[f * (k === 0 ? 0.6 : 1), o.height, t * 0.6]} /><meshStandardMaterial color={o.frameColor} /></mesh>
        ))}
      </group>
    );
  }
  // porta: folha entreaberta (30°) girando na dobradiça
  const sideSign = o.swingSide === 'left' ? 1 : -1;
  const hingeSign = o.hinge === 'left' ? -1 : 1;
  const hinge = add(add(c, mul(g.dir, (hingeSign * o.width) / 2)), mul(g.normal, (sideSign * t) / 2));
  const toOther = mul(g.dir, -hingeSign);
  const open = rad(30);
  // direção da folha: gira de toOther em direção à normal do lado de abertura
  const n = mul(g.normal, sideSign);
  const dirLeaf = add(mul(toOther, Math.cos(open)), mul(n, Math.sin(open)));
  const center = add(hinge, mul(dirLeaf, o.width / 2));
  const leafAngle = -Math.atan2(dirLeaf.y, dirLeaf.x);
  return (
    <group>
      <mesh position={[center.x, o.height / 2, center.y]} rotation={[0, leafAngle, 0]} castShadow>
        <boxGeometry args={[o.width - 0.02, o.height - 0.01, 0.035]} />
        <meshStandardMaterial color={o.frameColor} roughness={0.7} />
      </mesh>
      <mesh position={[c.x, o.height + 0.025, c.y]} rotation={[0, angle, 0]}>
        <boxGeometry args={[o.width, 0.05, t + 0.01]} />
        <meshStandardMaterial color={o.frameColor} />
      </mesh>
    </group>
  );
}

// ---------------------------------------------------------------- pisos
function Floor3D({ poly, floor, color }: { poly: { x: number; y: number }[]; floor: string; color: string }) {
  const geo = useMemo(() => {
    const shape = new THREE.Shape(poly.map((p) => new THREE.Vector2(p.x, p.y)));
    return new THREE.ShapeGeometry(shape);
  }, [poly]);
  const tex = floor === 'nenhum' ? null : canvasTex(`floor:${floor}:${color}`, () => floorPattern(floor as never, color, 512), 1 / FLOOR_TILE_M[floor as keyof typeof FLOOR_TILE_M]);
  return (
    <mesh geometry={geo} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.002, 0]} receiveShadow>
      <meshStandardMaterial color={tex ? '#ffffff' : color} map={tex} roughness={0.8} side={THREE.DoubleSide} />
    </mesh>
  );
}

// ---------------------------------------------------------------- móveis
function Furniture3D({ f, conflict }: { f: Furniture; conflict: boolean }) {
  const rough = f.finish === 'metal' ? 0.3 : f.finish === 'laca' || f.finish === 'ceramica' ? 0.35 : f.finish === 'madeira' ? 0.65 : 0.95;
  const metal = f.finish === 'metal' ? 0.6 : 0;
  const mat = <meshStandardMaterial color={conflict ? '#ef4444' : f.color} roughness={rough} metalness={metal} />;
  const dark = <meshStandardMaterial color={new THREE.Color(f.color).multiplyScalar(0.65)} roughness={rough} metalness={metal} />;
  const { w, d, h } = f;
  const B = (x: number, y: number, z: number, sx: number, sy: number, sz: number, m = mat) => (
    <mesh position={[x, y, z]} castShadow receiveShadow><boxGeometry args={[sx, sy, sz]} />{m}</mesh>
  );
  let body: React.ReactNode;
  switch (f.type) {
    case 'sofa': case 'sofa2': case 'armchair': {
      const arm = Math.min(0.18, w * 0.12), back = Math.min(0.22, d * 0.25), seatH = h * 0.5;
      body = (<>
        {B(0, seatH / 2, 0, w, seatH, d, dark)}
        {B(0, seatH + 0.06, back / 2, w - 2 * arm, 0.12, d - back)}
        {B(0, h / 2, -d / 2 + back / 2, w, h, back, dark)}
        {B(-w / 2 + arm / 2, h * 0.36, 0, arm, h * 0.72, d, dark)}
        {B(w / 2 - arm / 2, h * 0.36, 0, arm, h * 0.72, d, dark)}
      </>);
      break;
    }
    case 'bed-double': case 'bed-single':
      body = (<>
        {B(0, 0.15, 0, w, 0.3, d, dark)}
        {B(0, 0.38, 0.02, w - 0.04, 0.16, d - 0.06)}
        {B(0, 0.5, -d / 2 + 0.03, w + 0.04, 1.0, 0.06, dark)}
        {B(0, 0.5, -d / 2 + 0.3, w * 0.8, 0.1, 0.35, <meshStandardMaterial color="#f5f5f4" />)}
      </>);
      break;
    case 'coffee-table': case 'dining-table': case 'desk': {
      const legs = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
      body = (<>
        {B(0, h - 0.02, 0, w, 0.04, d)}
        {legs.map(([sx, sz], i) => <group key={i}>{B(sx * (w / 2 - 0.05), (h - 0.04) / 2, sz * (d / 2 - 0.05), 0.05, h - 0.04, 0.05, dark)}</group>)}
      </>);
      break;
    }
    case 'chair':
      body = (<>
        {B(0, 0.45, 0, w, 0.05, d)}
        {B(0, 0.7, -d / 2 + 0.03, w, 0.5, 0.05)}
        {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz], i) => <group key={i}>{B(sx * (w / 2 - 0.03), 0.22, sz * (d / 2 - 0.03), 0.04, 0.44, 0.04, dark)}</group>)}
      </>);
      break;
    case 'counter':
      body = (<>
        {B(0, (h - 0.04) / 2, 0, w, h - 0.04, d - 0.04, dark)}
        {B(0, h - 0.02, 0, w, 0.04, d)}
        {B(0, h - 0.03, 0, Math.min(0.5, w * 0.3), 0.045, d - 0.16, <meshStandardMaterial color="#9ca3af" metalness={0.8} roughness={0.25} />)}
      </>);
      break;
    case 'toilet':
      body = (<>
        {B(0, 0.4, -d / 2 + 0.09, w, 0.4, 0.18)}
        <mesh position={[0, 0.2, 0.08]} castShadow><cylinderGeometry args={[w * 0.45, w * 0.38, 0.4, 24]} />{mat}</mesh>
      </>);
      break;
    case 'shower':
      body = (<>
        {B(0, 0.03, 0, w, 0.06, d)}
        <mesh position={[0, h / 2, d / 2]}><boxGeometry args={[w, h, 0.01]} /><meshPhysicalMaterial color="#cfe8ff" transparent opacity={0.25} /></mesh>
        <mesh position={[w / 2, h / 2, 0]}><boxGeometry args={[0.01, h, d]} /><meshPhysicalMaterial color="#cfe8ff" transparent opacity={0.25} /></mesh>
      </>);
      break;
    default:
      body = B(0, h / 2, 0, w, h, d);
  }
  return (
    <group position={[f.x, 0, f.y]} rotation={[0, -rad(f.rotation), 0]}>
      {body}
    </group>
  );
}

// ---------------------------------------------------------------- cena
export function Scene3D() {
  const project = useProjectStore((s) => s.project);
  const { geoms, rooms, collisions } = useDerived();

  const { center, radius } = useMemo(() => {
    const pts = Object.values(project.nodes);
    if (!pts.length) return { center: new THREE.Vector3(0, 0, 0), radius: 5 };
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    return {
      center: new THREE.Vector3((minX + maxX) / 2, 0, (minY + maxY) / 2),
      radius: Math.max(3, Math.hypot(maxX - minX, maxY - minY)),
    };
  }, [project.nodes]);

  const byWall = useMemo(() => {
    const m: Record<string, Opening[]> = {};
    for (const o of Object.values(project.openings)) (m[o.wallId] ||= []).push(o);
    return m;
  }, [project.openings]);

  const cam = center.clone().add(new THREE.Vector3(radius * 0.35, radius * 1.7, radius * 0.75));

  return (
    <div className="absolute inset-0 bg-[#0c0d10]" data-testid="scene3d">
      <Canvas shadows camera={{ position: [cam.x, cam.y, cam.z], fov: 45, near: 0.05, far: 500 }} gl={{ preserveDrawingBuffer: true, antialias: true }}>
        <color attach="background" args={['#101216']} />
        <hemisphereLight args={['#dfe8ff', '#2a2622', 0.7]} />
        <ambientLight intensity={0.25} />
        <directionalLight
          position={[center.x + radius, radius * 2, center.z + radius * 0.6]}
          intensity={1.6}
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-radius * 1.5}
          shadow-camera-right={radius * 1.5}
          shadow-camera-top={radius * 1.5}
          shadow-camera-bottom={-radius * 1.5}
          shadow-bias={-0.0005}
        />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[center.x, -0.001, center.z]} receiveShadow>
          <planeGeometry args={[radius * 8, radius * 8]} />
          <meshStandardMaterial color="#1a1c21" roughness={1} />
        </mesh>
        <gridHelper args={[Math.ceil(radius * 6), Math.ceil(radius * 6), '#2b2f36', '#1e2127']} position={[center.x, 0.0005, center.z]} />

        {rooms.map((r) => {
          const fin = project.roomFinishes[r.key];
          const floor = fin?.floor ?? 'porcelanato';
          return (
            <group key={r.key}>
              <Floor3D poly={r.innerPolygon} floor={floor} color={fin?.floorColor ?? FLOOR_DEFAULT_COLORS[floor]} />
              {(fin?.rugs ?? []).map((rug) => (
                <mesh key={rug.id} position={[r.centroid.x + rug.dx, 0.008, r.centroid.y + rug.dy]} receiveShadow>
                  <boxGeometry args={[rug.w, 0.01, rug.d]} />
                  <meshStandardMaterial color={rug.color} roughness={1} />
                </mesh>
              ))}
            </group>
          );
        })}

        {Object.values(geoms).map((g) => <Wall3D key={g.wall.id} g={g} openings={byWall[g.wall.id] ?? []} />)}
        {Object.values(project.furniture).map((f) => <Furniture3D key={f.id} f={f} conflict={!!collisions[f.id]} />)}

        <OrbitControls target={center} makeDefault maxPolarAngle={Math.PI / 2 - 0.02} enableDamping />
      </Canvas>
      <div className="pointer-events-none absolute bottom-14 left-1/2 -translate-x-1/2 text-[11px] text-zinc-500">
        Arraste para orbitar · Botão direito para mover · Roda para zoom
      </div>
    </div>
  );
}

