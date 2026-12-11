import { test, expect } from 'vitest';
import { parseStl } from '@/lib/mesh/stl';
import { cubeTris, toBinaryStl, toAsciiStl } from '../fixtures/builders';

test('binary cube returns 12 triangles', () => {
  expect(parseStl(toBinaryStl(cubeTris(20)))).toHaveLength(12);
});

test('ascii cube returns 12 triangles', () => {
  expect(parseStl(toAsciiStl(cubeTris(20)))).toHaveLength(12);
});

test('binary stl keeps vertex coordinates', () => {
  const tris = parseStl(toBinaryStl(cubeTris(20)))!;
  const xs = tris.flatMap((t) => t.map((v) => v[0]));
  expect(Math.max(...xs)).toBe(20);
});

test('random bytes return null', () => {
  expect(parseStl(Buffer.from('this is not a model at all, just text'))).toBeNull();
});

test('binary header with mismatched count returns null', () => {
  const buf = toBinaryStl(cubeTris(20));
  buf.writeUInt32LE(13, 80);
  expect(parseStl(buf)).toBeNull();
});

test('binary stl whose header starts with "solid" still parses as binary', () => {
  const buf = toBinaryStl(cubeTris(5));
  buf.write('solid exported by cad', 0, 'ascii');
  expect(parseStl(buf)).toHaveLength(12);
});
