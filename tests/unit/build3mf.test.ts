import { describe, expect, it } from 'vitest';
import { strFromU8, unzipSync } from 'fflate';
import { build3mf, exportFileName, settingsSheet, type ExportRow } from '@/lib/export/build3mf';
import { parse3mf } from '@/lib/mesh/threemf';
import { boxTris, cubeTris } from '../fixtures/builders';

const row: ExportRow = {
  order_id: 'ORD-X1', file: 'cube.stl', material: 'PETG', color: 'black', size_mm: '20 x 20 x 20',
  layer_height: '0.2 mm', infill: '20% gyroid', walls: '3 walls (1.2 mm)', temps: '240/80', speed: '120 mm/s',
  supports: true, orientation: 'flat on the largest face', risk: 'low', reader_verdict: 'PRINTABLE',
  notes: 'a & b < "c"', created_at: '2026-12-11T23:00:00Z',
};

const bounds = (tris: ReturnType<typeof parse3mf>) => {
  const all = tris.flat();
  return [0, 1, 2].map((k) => [Math.min(...all.map((p) => p[k])), Math.max(...all.map((p) => p[k]))]);
};

describe('build3mf', () => {
  it('writes exactly the four core parts', () => {
    const parts = unzipSync(build3mf(cubeTris(20), row));
    expect(Object.keys(parts).sort()).toEqual(['3D/3dmodel.model', 'Metadata/print_settings.txt', '[Content_Types].xml', '_rels/.rels'].sort());
  });

  it('re-parses with our own reader to the same cube', () => {
    const tris = parse3mf(Buffer.from(build3mf(cubeTris(20), row)));
    expect(tris).toHaveLength(12);
    expect(bounds(tris)).toEqual([[0, 20], [0, 20], [0, 20]]);
  });

  it('merges several bodies into one object and keeps their positions', () => {
    const out = build3mf([...boxTris(0, 0, 0, 10, 10, 10), ...boxTris(30, 0, 0, 10, 10, 10)], row);
    const model = strFromU8(unzipSync(out)['3D/3dmodel.model']);
    expect(model.match(/<object /g)).toHaveLength(1);
    const tris = parse3mf(Buffer.from(out));
    expect(tris).toHaveLength(24);
    expect(bounds(tris)).toEqual([[0, 40], [0, 10], [0, 10]]);
  });

  it('uses millimetres, names the app, dedupes vertices and escapes metadata', () => {
    const model = strFromU8(unzipSync(build3mf(cubeTris(20), row))['3D/3dmodel.model']);
    expect(model).toContain('unit="millimeter"');
    expect(model).toContain('<metadata name="Application">Print Master</metadata>');
    expect(model.match(/<vertex /g)).toHaveLength(8);
    expect(model).toContain('a &amp; b &lt; &quot;c&quot;');
    expect(model).not.toContain('a & b');
  });

  it('settings sheet carries every saved value verbatim', () => {
    const sheet = settingsSheet(row);
    for (const v of ['ORD-X1', 'cube.stl', 'PETG', 'black', '20 x 20 x 20', '0.2 mm', '20% gyroid', '3 walls (1.2 mm)', '240/80', '120 mm/s', 'Supports: Yes', 'flat on the largest face', 'PRINTABLE', 'a & b < "c"'])
      expect(sheet).toContain(v);
    expect(sheet).toContain('Print Master does not slice');
    expect(strFromU8(unzipSync(build3mf(cubeTris(20), row))['Metadata/print_settings.txt'])).toBe(sheet);
  });
});

describe('exportFileName', () => {
  it('keeps a safe stem and adds the order id', () => {
    expect(exportFileName('My Vase (5).3mf', 'ORD-X1')).toBe('My_Vase_5-ORD-X1.3mf');
    expect(exportFileName('cube.stl', 'ORD-X1')).toBe('cube-ORD-X1.3mf');
    expect(exportFileName('../.stl', 'ORD-X1')).toBe('model-ORD-X1.3mf');
  });
});

describe('build3mf review fixes', () => {
  it('drops characters XML 1.0 forbids from metadata', () => {
    const model = strFromU8(unzipSync(build3mf(cubeTris(20), { ...row, file: 'a\u001Bb.stl', notes: 'bad\u0007bell \uFFFF' }))['3D/3dmodel.model']);
    expect(model).not.toMatch(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/);
    expect(model).toContain('<metadata name="Title">ab.stl</metadata>');
  });
  it('refuses a mesh with no triangles left after welding', () => {
    expect(() => build3mf([[[0, 0, 0], [1e-7, 0, 0], [0, 1e-7, 0]]], row)).toThrow(/no printable triangles/i);
  });
});
