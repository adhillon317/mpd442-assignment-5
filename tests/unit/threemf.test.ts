import { test, expect } from 'vitest';
import { zipSync, strToU8 } from 'fflate';
import { existsSync, readFileSync } from 'node:fs';
import { parse3mf } from '@/lib/mesh/threemf';
import type { Tri } from '@/lib/mesh/types';

const cubeMesh = `<mesh><vertices>
<vertex x="0" y="0" z="0"/><vertex x="1" y="0" z="0"/><vertex x="1" y="1" z="0"/><vertex x="0" y="1" z="0"/>
<vertex x="0" y="0" z="1"/><vertex x="1" y="0" z="1"/><vertex x="1" y="1" z="1"/><vertex x="0" y="1" z="1"/>
</vertices><triangles>
<triangle v1="0" v2="2" v3="1"/><triangle v1="0" v2="3" v3="2"/>
<triangle v1="4" v2="5" v3="6"/><triangle v1="4" v2="6" v3="7"/>
<triangle v1="0" v2="1" v3="5"/><triangle v1="0" v2="5" v3="4"/>
<triangle v1="1" v2="2" v3="6"/><triangle v1="1" v2="6" v3="5"/>
<triangle v1="2" v2="3" v3="7"/><triangle v1="2" v2="7" v3="6"/>
<triangle v1="3" v2="0" v3="4"/><triangle v1="3" v2="4" v3="7"/>
</triangles></mesh>`;

const zip = (files: Record<string, string>) =>
  Buffer.from(zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)]))));

const minmax = (tris: Tri[], axis: number) => {
  const vals = tris.flatMap((t) => t.map((v) => v[axis]));
  return [Math.min(...vals), Math.max(...vals)];
};

test('single object model in millimeters', () => {
  const buf = zip({
    '3D/3dmodel.model': `<model unit="millimeter"><resources><object id="1" type="model">${cubeMesh}</object></resources><build><item objectid="1"/></build></model>`,
  });
  const tris = parse3mf(buf);
  expect(tris).toHaveLength(12);
  expect(minmax(tris, 0)).toEqual([0, 1]);
});

test('bambu style: component with p:path and transform translates the cube', () => {
  const buf = zip({
    '3D/3dmodel.model': `<model unit="millimeter" xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06"><resources>
<object id="2" type="model"><components><component p:path="/3D/Objects/object_1.model" objectid="1" transform="1 0 0 0 1 0 0 0 1 10 10 5"/></components></object>
</resources><build><item objectid="2"/></build></model>`,
    '3D/Objects/object_1.model': `<model unit="millimeter"><resources><object id="1" type="model">${cubeMesh}</object></resources></model>`,
  });
  const tris = parse3mf(buf);
  expect(tris).toHaveLength(12);
  expect(minmax(tris, 0)).toEqual([10, 11]);
  expect(minmax(tris, 2)).toEqual([5, 6]);
});

test('centimeter unit scales by 10', () => {
  const buf = zip({
    '3D/3dmodel.model': `<model unit="centimeter"><resources><object id="1">${cubeMesh}</object></resources><build><item objectid="1"/></build></model>`,
  });
  expect(minmax(parse3mf(buf), 1)).toEqual([0, 10]);
});

test('build item transform is applied', () => {
  const buf = zip({
    '3D/3dmodel.model': `<model><resources><object id="1">${cubeMesh}</object></resources><build><item objectid="1" transform="2 0 0 0 2 0 0 0 2 0 0 0"/></build></model>`,
  });
  expect(minmax(parse3mf(buf), 0)).toEqual([0, 2]);
});

test('non-zip buffer throws a readable error', () => {
  expect(() => parse3mf(Buffer.from('definitely not a zip file'))).toThrow(/3mf|zip/i);
});

test('zip without a .model file throws', () => {
  expect(() => parse3mf(zip({ 'readme.txt': 'hi' }))).toThrow(/model/i);
});

test('component cycles stop instead of looping forever', () => {
  const buf = zip({
    '3D/3dmodel.model': `<model><resources><object id="1"><components><component objectid="1"/></components></object></resources><build><item objectid="1"/></build></model>`,
  });
  expect(parse3mf(buf)).toEqual([]);
});

const vase = 'tests/fixtures/vase.3mf';
test.skipIf(!existsSync(vase))('real vase fixture yields more than 1000 triangles', () => {
  expect(parse3mf(readFileSync(vase)).length).toBeGreaterThan(1000);
});
