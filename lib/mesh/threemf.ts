import { unzipSync, strFromU8 } from 'fflate';
import type { Tri, Vec3 } from './types';

type Mat = number[]; // 12 numbers, row-vector convention (3MF)
interface Obj { verts: Vec3[] | null; tris: number[][] | null; comps: { id: string | null; path: string | null; tf: string | null }[] }

const IDENTITY: Mat = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
const UNIT_MM: Record<string, number> = { micron: 0.001, millimeter: 1, centimeter: 10, meter: 1000, inch: 25.4, foot: 304.8 };
const MAX_DEPTH = 8;

// Accepts a namespace prefix: matches both path="..." and p:path="..."
const attr = (s: string, name: string): string | null => {
  const r = new RegExp('(?:^|[\\s:])' + name + '="([^"]*)"').exec(s);
  return r ? r[1] : null;
};
const norm = (p: string | null) => (p || '').replace(/^\//, '');
const mat = (s: string | null): Mat => {
  const a = (s || '').trim().split(/\s+/).map(Number);
  return a.length === 12 && a.every(Number.isFinite) ? a : IDENTITY;
};
/** Apply a first, then b (row-vector convention). */
function mul(a: Mat, b: Mat): Mat {
  const r: number[] = [];
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 3; j++) {
      const A = i < 3 ? [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]] : [a[9], a[10], a[11]];
      r.push(A[0] * b[j] + A[1] * b[3 + j] + A[2] * b[6 + j] + (i === 3 ? b[9 + j] : 0));
    }
  return r;
}

const MAX_ENTRY_BYTES = 50 * 1024 * 1024;
const MAX_TRIANGLES = 1_000_000;
const TOO_BIG = 'This 3MF is too large or too complex to read (it unpacks to far more data than its file size suggests).';
class TooBig extends Error {}

/** Parse a 3MF (zip of .model XML) into triangles in millimeters. Throws a readable Error on bad input. */
export function parse3mf(buf: Buffer): Tri[] {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(new Uint8Array(buf), { filter: (f) => { if (f.originalSize > MAX_ENTRY_BYTES) throw new TooBig(); return true; } });
  } catch (e) {
    if (e instanceof TooBig) throw new Error(TOO_BIG);
    throw new Error('This is not a valid 3MF file (it could not be opened as a zip archive).');
  }
  const names = Object.keys(files).filter((f) => /\.model$/i.test(f));
  if (!names.length) throw new Error('This 3MF archive has no .model file inside it.');
  const mainName = names.find((f) => /(^|\/)3dmodel\.model$/i.test(f)) || names[0];

  const objs: Record<string, Obj> = {};
  let unit = 'millimeter';
  const builds: { id: string | null; tf: string | null }[] = [];

  for (const f of names) {
    const t = strFromU8(files[f]);
    if (f === mainName) {
      const mm = /<model\b([^>]*)>/.exec(t);
      if (mm) unit = attr(mm[1], 'unit') || unit;
      const bm = /<build\b[^>]*>([\s\S]*?)<\/build>/.exec(t);
      if (bm) for (const im of bm[1].matchAll(/<item\b([^>]*?)\/?>/g)) builds.push({ id: attr(im[1], 'objectid'), tf: attr(im[1], 'transform') });
    }
    for (const om of t.matchAll(/<object\b([^>]*)>([\s\S]*?)<\/object>/g)) {
      const body = om[2];
      const o: Obj = { verts: null, tris: null, comps: [] };
      const mesh = /<mesh\b[^>]*>([\s\S]*?)<\/mesh>/.exec(body);
      if (mesh) {
        o.verts = [...mesh[1].matchAll(/<vertex\b([^>]*?)\/?>/g)].map((m) => [Number(attr(m[1], 'x')), Number(attr(m[1], 'y')), Number(attr(m[1], 'z'))] as Vec3);
        o.tris = [...mesh[1].matchAll(/<triangle\b([^>]*?)\/?>/g)].map((m) => [Number(attr(m[1], 'v1')), Number(attr(m[1], 'v2')), Number(attr(m[1], 'v3'))]);
      }
      for (const cm of body.matchAll(/<component\b([^>]*?)\/?>/g)) o.comps.push({ id: attr(cm[1], 'objectid'), path: attr(cm[1], 'path'), tf: attr(cm[1], 'transform') });
      objs[f + '|' + attr(om[1], 'id')] = o;
    }
  }

  const out: Tri[] = [];
  const emit = (file: string, id: string | null, M: Mat, depth: number) => {
    if (depth > MAX_DEPTH) return;
    const o = objs[file + '|' + id];
    if (!o) return;
    if (o.verts && o.tris) {
      const P = o.verts.map((p): Vec3 => [
        p[0] * M[0] + p[1] * M[3] + p[2] * M[6] + M[9],
        p[0] * M[1] + p[1] * M[4] + p[2] * M[7] + M[10],
        p[0] * M[2] + p[1] * M[5] + p[2] * M[8] + M[11],
      ]);
      if (out.length + o.tris.length > MAX_TRIANGLES) throw new Error(TOO_BIG);
      for (const t of o.tris) if (P[t[0]] && P[t[1]] && P[t[2]]) out.push([[...P[t[0]]], [...P[t[1]]], [...P[t[2]]]] as Tri); // copies: triangles share vertices, scaling must not compound
    }
    for (const c of o.comps) emit(c.path ? norm(c.path) : file, c.id, mul(mat(c.tf), M), depth + 1);
  };

  if (builds.length) for (const b of builds) emit(mainName, b.id, mat(b.tf), 0);
  else
    for (const k of Object.keys(objs)) {
      const i = k.lastIndexOf('|');
      if (objs[k].tris) emit(k.slice(0, i), k.slice(i + 1), IDENTITY, 0);
    }

  const scale = UNIT_MM[unit] ?? 1;
  if (scale !== 1) for (const t of out) for (const p of t) { p[0] *= scale; p[1] *= scale; p[2] *= scale; }
  return out;
}
