import { parseStl } from '@/lib/mesh/stl';
import { parseObj } from '@/lib/mesh/obj';
import { parse3mf } from '@/lib/mesh/threemf';
import type { Tri } from '@/lib/mesh/types';
import { build3mf, exportFileName, type ExportRow } from './build3mf';

export interface ExportStore { byOrderId(id: string): Promise<ExportRow | null> }

const MAX_BYTES = 4 * 1024 * 1024;
/** Vercel caps a buffered function response at 4.5 MB; stay under it. */
export const MAX_RESPONSE_BYTES = 4.4 * 1024 * 1024;
const SUPPORTED = 'Upload an STL, OBJ or 3MF file.';
const json = (status: number, message: string) => Response.json({ message }, { status });

/** Re-reads the uploaded model into world-space triangles. Throws Error with a readable message. */
export function trisFromUpload(buf: Buffer, fileName: string): Tri[] {
  const ext = (fileName.split('.').pop() || '').toLowerCase();
  let tris: Tri[] | null;
  if (ext === 'stl') tris = parseStl(buf);
  else if (ext === 'obj') tris = parseObj(buf.toString('utf8'));
  else if (ext === '3mf') tris = parse3mf(buf);
  else throw new Error(`Unsupported file type. ${SUPPORTED}`);
  const ok = (tris ?? []).filter((t) => t.every((p) => p.every(Number.isFinite)));
  if (!ok.length) throw new Error('No readable triangles were found in the file.');
  return ok;
}

/** POST /api/export: same model + saved order id in, portable 3MF out. No AI call. */
export async function handleExport(form: FormData, store: ExportStore, opts: { maxResponseBytes?: number } = {}): Promise<Response> {
  const orderId = form.get('orderId');
  const file = form.get('file');
  if (typeof orderId !== 'string' || !orderId.trim()) return json(400, 'Missing order id.');
  if (!(file instanceof File)) return json(400, `Missing file. ${SUPPORTED}`);
  if (!/\.(stl|obj|3mf)$/i.test(file.name)) return json(400, `Unsupported file type. ${SUPPORTED}`);
  if (file.size > MAX_BYTES) return json(400, 'The file is over the 4 MB limit.');

  let row: ExportRow | null;
  try {
    row = await store.byOrderId(orderId.trim());
  } catch (e) {
    return json(500, e instanceof Error ? e.message : 'Could not read the saved settings.');
  }
  if (!row) return json(404, `No saved settings for order ${orderId.trim()}.`);

  let tris: Tri[];
  try {
    tris = trisFromUpload(Buffer.from(await file.arrayBuffer()), file.name);
  } catch (e) {
    return json(400, e instanceof Error ? e.message : 'The file could not be read.');
  }

  let body: Uint8Array;
  try {
    body = build3mf(tris, row);
  } catch (e) {
    return json(400, e instanceof Error ? e.message : 'The model could not be written.');
  }
  if (body.byteLength > (opts.maxResponseBytes ?? MAX_RESPONSE_BYTES))
    return json(413, 'This model is too large to download as one 3MF (over 4.4 MB once written). Export a lighter version of the model and try again.');
  return new Response(body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength) as ArrayBuffer, {
    status: 200,
    headers: {
      'Content-Type': 'model/3mf',
      'Content-Disposition': `attachment; filename="${exportFileName(file.name, row.order_id)}"`,
      'Cache-Control': 'no-store',
    },
  });
}
