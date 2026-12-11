import type { Tri, Vec3 } from './types';

/** Parse a binary or ASCII STL. Returns null when the bytes are not an STL. */
export function parseStl(buf: Buffer): Tri[] | null {
  if (buf.length >= 84) {
    const count = buf.readUInt32LE(80);
    if (buf.length === 84 + 50 * count && count > 0) return parseBinary(buf, count);
  }
  const head = buf.subarray(0, 512).toString('latin1').trimStart().toLowerCase();
  if (head.startsWith('solid') && buf.toString('latin1').toLowerCase().includes('facet')) {
    return parseAscii(buf.toString('latin1'));
  }
  return null;
}

function parseBinary(buf: Buffer, count: number): Tri[] {
  const tris: Tri[] = [];
  for (let i = 0; i < count; i++) {
    const o = 84 + 50 * i + 12;
    const v = (j: number): Vec3 => [
      buf.readFloatLE(o + 12 * j),
      buf.readFloatLE(o + 12 * j + 4),
      buf.readFloatLE(o + 12 * j + 8),
    ];
    tris.push([v(0), v(1), v(2)]);
  }
  return tris;
}

function parseAscii(text: string): Tri[] {
  const tris: Tri[] = [];
  const re = /vertex\s+(\S+)\s+(\S+)\s+(\S+)/gi;
  const pts: Vec3[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) pts.push([Number(m[1]), Number(m[2]), Number(m[3])]);
  for (let i = 0; i + 2 < pts.length; i += 3) tris.push([pts[i], pts[i + 1], pts[i + 2]]);
  return tris;
}
