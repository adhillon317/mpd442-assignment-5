import type { Tri, Vec3 } from './types';

/** Parse Wavefront OBJ text. Polygons are fan-triangulated; vt/vn are ignored. */
export function parseObj(text: string): Tri[] {
  const verts: Vec3[] = [];
  const tris: Tri[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (line.startsWith('v ')) {
      const p = line.split(/\s+/).slice(1, 4).map(Number);
      verts.push([p[0], p[1], p[2]]);
    } else if (line.startsWith('f ')) {
      const idx = line
        .split(/\s+/)
        .slice(1)
        .map((tok) => {
          const n = parseInt(tok.split('/')[0], 10);
          return n < 0 ? verts.length + n : n - 1;
        });
      if (idx.length < 3 || idx.some((i) => !(i >= 0 && i < verts.length))) continue;
      for (let k = 1; k + 1 < idx.length; k++) tris.push([verts[idx[0]], verts[idx[k]], verts[idx[k + 1]]]);
    }
  }
  return tris;
}
