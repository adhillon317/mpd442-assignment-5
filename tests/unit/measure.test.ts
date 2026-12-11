import { test, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { measureMesh } from '@/lib/mesh/measure';
import { boxTris, cubeTris, toBinaryStl, toAsciiStl } from '../fixtures/builders';

const ok = (r: ReturnType<typeof measureMesh>) => {
  if (!r.ok) throw new Error('expected ok, got: ' + r.reason);
  return r.measurements;
};

test('20 mm cube: 8 cm3, 20/20/20, watertight, one body, no overhang', () => {
  const m = ok(measureMesh(toBinaryStl(cubeTris(20)), 'cube.stl'));
  expect(m.format).toBe('binary_stl');
  expect(m.volumeCm3).toBeCloseTo(8, 2);
  expect(m.sizeMm).toEqual({ x: 20, y: 20, z: 20 });
  expect(m.watertight).toBe(true);
  expect(m.nonManifoldEdges).toBe(0);
  expect(m.bodies).toBe(1);
  expect(m.fit).toBe('FITS');
  expect(m.overhangAreaPercent).toBe(0);
  expect(m.maxOverhangDegFromVertical).toBe(0);
});

test('ascii stl is reported as ascii_stl', () => {
  expect(ok(measureMesh(toAsciiStl(cubeTris(20)), 'cube.STL')).format).toBe('ascii_stl');
});

test('two separate cubes are two bodies', () => {
  const tris = [...boxTris(0, 0, 0, 10, 10, 10), ...boxTris(50, 0, 0, 10, 10, 10)];
  expect(ok(measureMesh(toBinaryStl(tris), 'two.stl')).bodies).toBe(2);
});

test('a 300 mm bar is TOO LARGE', () => {
  const m = ok(measureMesh(toBinaryStl(boxTris(0, 0, 0, 300, 10, 10)), 'bar.stl'));
  expect(m.fit).toBe('TOO LARGE');
  expect(m.sizeMm.x).toBe(300);
});

test('a slab floating above the plate is an overhang: percent above 5 and angle 90', () => {
  const tris = [...boxTris(0, 0, 0, 10, 10, 10), ...boxTris(-10, -10, 10, 30, 30, 2)];
  const m = ok(measureMesh(toBinaryStl(tris), 'mushroom.stl'));
  expect(m.overhangAreaPercent).toBeGreaterThan(5);
  expect(m.maxOverhangDegFromVertical).toBe(90);
});

test('faces resting on the build plate are not overhangs', () => {
  expect(ok(measureMesh(toBinaryStl(boxTris(0, 0, 5, 20, 20, 20)), 'raised.stl')).overhangAreaPercent).toBe(0);
});

test('obj is measured', () => {
  const obj = 'v 0 0 0\nv 10 0 0\nv 10 10 0\nv 0 10 0\nv 0 0 10\nv 10 0 10\nv 10 10 10\nv 0 10 10\n' +
    'f 1 4 3 2\nf 5 6 7 8\nf 1 2 6 5\nf 2 3 7 6\nf 3 4 8 7\nf 4 1 5 8\n';
  const m = ok(measureMesh(Buffer.from(obj), 'cube.obj'));
  expect(m.format).toBe('obj');
  expect(m.volumeCm3).toBeCloseTo(1, 2);
});

test('wrong extension is rejected and names the accepted formats', () => {
  const r = measureMesh(Buffer.from('anything'), 'part.step');
  expect(r.ok).toBe(false);
  if (!r.ok) expect(r.reason).toMatch(/STL.*OBJ.*3MF/);
});

test('empty and garbage bytes are rejected', () => {
  expect(measureMesh(Buffer.alloc(0), 'a.stl').ok).toBe(false);
  expect(measureMesh(Buffer.from('garbage garbage garbage'), 'a.stl').ok).toBe(false);
  expect(measureMesh(Buffer.from('PK not really a zip'), 'a.3mf').ok).toBe(false);
});

test('NaN coordinates are dropped instead of poisoning the result', () => {
  const buf = toBinaryStl(cubeTris(20));
  buf.writeFloatLE(NaN, 84 + 12);
  expect(ok(measureMesh(buf, 'nan.stl')).sizeMm.x).toBe(20);
});

const vase = 'tests/fixtures/vase.3mf';
test.skipIf(!existsSync(vase))('real vase is 95.8 x 95.43 x 152.15 mm', () => {
  const m = ok(measureMesh(readFileSync(vase), 'Vase(5).3mf'));
  expect(Math.abs(m.sizeMm.x - 95.8)).toBeLessThan(0.05);
  expect(Math.abs(m.sizeMm.y - 95.43)).toBeLessThan(0.05);
  expect(Math.abs(m.sizeMm.z - 152.15)).toBeLessThan(0.05);
});
