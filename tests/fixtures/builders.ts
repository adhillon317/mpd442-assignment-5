import type { Tri, Vec3 } from '@/lib/mesh/types';

/** Box with min corner at (x,y,z) and the given sizes; 12 outward-facing triangles. */
export function boxTris(x: number, y: number, z: number, dx: number, dy: number, dz: number): Tri[] {
  const p = (i: number, j: number, k: number): Vec3 => [x + i * dx, y + j * dy, z + k * dz];
  const quad = (a: Vec3, b: Vec3, c: Vec3, d: Vec3): Tri[] => [[a, b, c], [a, c, d]];
  return [
    ...quad(p(0, 0, 0), p(0, 1, 0), p(1, 1, 0), p(1, 0, 0)), // bottom (normal -z)
    ...quad(p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1)), // top (+z)
    ...quad(p(0, 0, 0), p(1, 0, 0), p(1, 0, 1), p(0, 0, 1)), // front (-y)
    ...quad(p(0, 1, 0), p(0, 1, 1), p(1, 1, 1), p(1, 1, 0)), // back (+y)
    ...quad(p(0, 0, 0), p(0, 0, 1), p(0, 1, 1), p(0, 1, 0)), // left (-x)
    ...quad(p(1, 0, 0), p(1, 1, 0), p(1, 1, 1), p(1, 0, 1)), // right (+x)
  ];
}

export function cubeTris(size: number): Tri[] {
  return boxTris(0, 0, 0, size, size, size);
}

function normal(t: Tri): Vec3 {
  const [a, b, c] = t;
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n: Vec3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const l = Math.hypot(...n) || 1;
  return [n[0] / l, n[1] / l, n[2] / l];
}

export function toBinaryStl(tris: Tri[]): Buffer {
  const buf = Buffer.alloc(84 + 50 * tris.length);
  buf.write('binary stl test fixture', 0, 'ascii');
  buf.writeUInt32LE(tris.length, 80);
  tris.forEach((t, i) => {
    const o = 84 + 50 * i;
    const n = normal(t);
    [n, ...t].forEach((v, j) => v.forEach((c, k) => buf.writeFloatLE(c, o + 12 * j + 4 * k)));
  });
  return buf;
}

export function toAsciiStl(tris: Tri[]): Buffer {
  const lines = ['solid test'];
  for (const t of tris) {
    const n = normal(t);
    lines.push(`  facet normal ${n.join(' ')}`, '    outer loop');
    for (const v of t) lines.push(`      vertex ${v.join(' ')}`);
    lines.push('    endloop', '  endfacet');
  }
  lines.push('endsolid test');
  return Buffer.from(lines.join('\n'), 'ascii');
}
