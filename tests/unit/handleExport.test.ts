import { describe, expect, it } from 'vitest';
import { handleExport, type ExportStore } from '@/lib/export/handleExport';
import type { ExportRow } from '@/lib/export/build3mf';
import { parse3mf } from '@/lib/mesh/threemf';
import { cubeTris, toBinaryStl } from '../fixtures/builders';

const row: ExportRow = {
  order_id: 'ORD-X1', file: 'cube.stl', material: 'PLA', color: 'white', size_mm: '20 x 20 x 20',
  layer_height: '0.2 mm', infill: '15%', walls: '3', temps: '210/60', speed: '60 mm/s', supports: false,
  orientation: 'flat', risk: 'low', reader_verdict: 'PRINTABLE', notes: '',
};
const store = (r: ExportRow | null): ExportStore => ({ byOrderId: async (id) => (r && id === r.order_id ? r : null) });

function form(parts: { orderId?: string; file?: File }) {
  const f = new FormData();
  if (parts.orderId !== undefined) f.set('orderId', parts.orderId);
  if (parts.file) f.set('file', parts.file);
  return f;
}
const cube = () => new File([new Uint8Array(toBinaryStl(cubeTris(20)))], 'cube.stl');
const msg = async (r: Response) => ((await r.json()) as { message: string }).message;

describe('handleExport', () => {
  it('400 without an order id', async () => {
    const r = await handleExport(form({ file: cube() }), store(row));
    expect(r.status).toBe(400);
  });
  it('400 without a file', async () => {
    const r = await handleExport(form({ orderId: 'ORD-X1' }), store(row));
    expect(r.status).toBe(400);
  });
  it('400 for an unsupported type, naming the supported ones', async () => {
    const r = await handleExport(form({ orderId: 'ORD-X1', file: new File(['x'], 'part.step') }), store(row));
    expect(r.status).toBe(400);
    expect(await msg(r)).toMatch(/STL.*OBJ.*3MF/);
  });
  it('400 for a file over 4 MB', async () => {
    const big = new File([new Uint8Array(5 * 1024 * 1024)], 'big.stl');
    const r = await handleExport(form({ orderId: 'ORD-X1', file: big }), store(row));
    expect(r.status).toBe(400);
    expect(await msg(r)).toMatch(/4 MB/);
  });
  it('404 for an unknown order', async () => {
    const r = await handleExport(form({ orderId: 'ORD-NOPE', file: cube() }), store(row));
    expect(r.status).toBe(404);
    expect(await msg(r)).toContain('No saved settings for order ORD-NOPE');
  });
  it('400 for an unreadable model', async () => {
    const r = await handleExport(form({ orderId: 'ORD-X1', file: new File(['garbage'], 'bad.stl') }), store(row));
    expect(r.status).toBe(400);
  });
  it('500 with the message when the store fails', async () => {
    const r = await handleExport(form({ orderId: 'ORD-X1', file: cube() }), { byOrderId: async () => { throw new Error('db down'); } });
    expect(r.status).toBe(500);
    expect(await msg(r)).toContain('db down');
  });
  it('200 with a 3MF attachment that re-parses to the cube', async () => {
    const r = await handleExport(form({ orderId: 'ORD-X1', file: cube() }), store(row));
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toBe('model/3mf');
    expect(r.headers.get('content-disposition')).toBe('attachment; filename="cube-ORD-X1.3mf"');
    const tris = parse3mf(Buffer.from(await r.arrayBuffer()));
    expect(tris).toHaveLength(12);
  });
  it('413 with a readable message when the 3MF would be too large to send', async () => {
    const r = await handleExport(form({ orderId: 'ORD-X1', file: cube() }), store(row), { maxResponseBytes: 100 });
    expect(r.status).toBe(413);
    expect(await msg(r)).toMatch(/too large to download/i);
  });
  it('400 when the model has no printable triangles', async () => {
    const tiny = 'solid c\nfacet normal 0 0 0\nouter loop\nvertex 0 0 0\nvertex 0.0000001 0 0\nvertex 0 0.0000001 0\nendloop\nendfacet\nendsolid c\n';
    const r = await handleExport(form({ orderId: 'ORD-X1', file: new File([tiny], 'tiny.stl') }), store(row));
    expect(r.status).toBe(400);
  });
});
