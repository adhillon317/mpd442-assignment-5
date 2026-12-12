import { parseStl } from './stl';
import { parseObj } from './obj';
import { parse3mf } from './threemf';
import type { Tri } from './types';

export interface Measurements {
  format: 'binary_stl' | 'ascii_stl' | 'obj' | '3mf';
  triangles: number;
  bodies: number;
  watertight: boolean;
  nonManifoldEdges: number;
  volumeCm3: number;
  sizeMm: { x: number; y: number; z: number };
  fit: 'FITS' | 'TOO LARGE';
  overhangAreaPercent: number;
  maxOverhangDegFromVertical: number;
}
export type MeasureResult = { ok: true; measurements: Measurements } | { ok: false; reason: string };

export const BUILD_VOLUME_MM = 256;
const SUPPORTED = 'This service reads STL, OBJ and 3MF files only.';
const r2 = (v: number) => Math.round(v * 100) / 100;

export function measureMesh(buf: Buffer, fileName: string): MeasureResult {
  const ext = (fileName.split('.').pop() || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8);
  let tris: Tri[];
  let format: Measurements['format'];
  try {
    if (ext === 'stl') {
      const t = parseStl(buf);
      if (!t) return { ok: false, reason: `The file is not a readable STL. ${SUPPORTED}` };
      tris = t;
      format = buf.length === 84 + 50 * buf.readUInt32LE(80) ? 'binary_stl' : 'ascii_stl';
    } else if (ext === 'obj') {
      tris = parseObj(buf.toString('utf8'));
      format = 'obj';
    } else if (ext === '3mf') {
      tris = parse3mf(buf);
      format = '3mf';
    } else {
      return { ok: false, reason: `Unsupported file type ".${ext}". ${SUPPORTED}` };
    }
  } catch (e) {
    return { ok: false, reason: e instanceof Error ? e.message : 'The file could not be read.' };
  }
  tris = tris.filter((t) => t.every((p) => p.every(Number.isFinite)));
  if (!tris.length) return { ok: false, reason: `No readable triangles were found in the ${format} file.` };

  // merge vertices (1e-4 mm), count edges, union-find bodies
  const ids = new Map<string, number>();
  const vid = (p: number[]) => {
    const k = p.map((c) => Math.round(c * 1e4)).join(',');
    let i = ids.get(k);
    if (i === undefined) { i = ids.size; ids.set(k, i); }
    return i;
  };
  const faces = tris.map((t) => t.map(vid));
  const parent = Array.from({ length: ids.size }, (_, i) => i);
  const find = (x: number) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
  const edges = new Map<string, number>();
  for (const f of faces)
    for (let k = 0; k < 3; k++) {
      const a = f[k], b = f[(k + 1) % 3];
      parent[find(a)] = find(b);
      const key = a < b ? a + '_' + b : b + '_' + a;
      edges.set(key, (edges.get(key) || 0) + 1);
    }
  let bad = 0;
  for (const c of edges.values()) if (c !== 2) bad++;
  const bodies = new Set(faces.map((f) => find(f[0]))).size;

  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const t of tris) for (const p of t) for (let a = 0; a < 3; a++) { min[a] = Math.min(min[a], p[a]); max[a] = Math.max(max[a], p[a]); }
  const size = [0, 1, 2].map((a) => max[a] - min[a]);

  let vol = 0, area = 0, ovArea = 0, maxOv = 0;
  for (const [a, b, c] of tris) {
    vol += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const len = Math.hypot(n[0], n[1], n[2]);
    if (len === 0) continue;
    const fa = len / 2;
    area += fa;
    const onPlate = Math.max(a[2], b[2], c[2]) - min[2] < 1e-3;
    const down = -n[2] / len; // 1 = faces straight down
    if (!onPlate && down > Math.SQRT1_2) {
      ovArea += fa;
      maxOv = Math.max(maxOv, (Math.asin(Math.min(1, down)) * 180) / Math.PI);
    }
  }

  return {
    ok: true,
    measurements: {
      format,
      triangles: tris.length,
      bodies,
      watertight: bad === 0,
      nonManifoldEdges: bad,
      volumeCm3: r2(Math.abs(vol) / 1000),
      sizeMm: { x: r2(size[0]), y: r2(size[1]), z: r2(size[2]) },
      fit: size.every((s) => s <= BUILD_VOLUME_MM) ? 'FITS' : 'TOO LARGE',
      overhangAreaPercent: r2(area ? (ovArea / area) * 100 : 0),
      maxOverhangDegFromVertical: r2(maxOv),
    },
  };
}
