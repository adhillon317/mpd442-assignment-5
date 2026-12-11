import { test, expect } from 'vitest';
import { parseObj } from '@/lib/mesh/obj';

const cubeQuads = `# cube
v 0 0 0
v 1 0 0
v 1 1 0
v 0 1 0
v 0 0 1
v 1 0 1
v 1 1 1
v 0 1 1
f 1 4 3 2
f 5 6 7 8
f 1 2 6 5
f 2 3 7 6
f 3 4 8 7
f 4 1 5 8
`;

test('cube with quad faces gives 12 triangles', () => {
  expect(parseObj(cubeQuads)).toHaveLength(12);
});

test('f with v/vt/vn indices parses', () => {
  const t = parseObj('v 0 0 0\nv 1 0 0\nv 0 1 0\nvt 0 0\nvn 0 0 1\nf 1/1/1 2/1/1 3/1/1\n');
  expect(t).toHaveLength(1);
  expect(t[0][1]).toEqual([1, 0, 0]);
});

test('negative indices are relative to the end', () => {
  const t = parseObj('v 0 0 0\nv 1 0 0\nv 0 1 0\nf -3 -2 -1\n');
  expect(t).toHaveLength(1);
  expect(t[0][0]).toEqual([0, 0, 0]);
  expect(t[0][2]).toEqual([0, 1, 0]);
});

test('empty text returns an empty list', () => {
  expect(parseObj('')).toEqual([]);
});

test('face referencing a missing vertex is skipped, not thrown', () => {
  expect(parseObj('v 0 0 0\nf 1 2 3\n')).toEqual([]);
});
