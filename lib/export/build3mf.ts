import { strToU8, zipSync } from 'fflate';
import type { Tri } from '@/lib/mesh/types';

/** One saved settings row, as stored in Supabase (snake_case columns). */
export interface ExportRow {
  order_id: string; file: string; material: string; color: string; size_mm: string;
  layer_height: string; infill: string; walls: string; temps: string; speed: string; supports: boolean;
  orientation: string; risk: string; reader_verdict: string; notes: string; created_at?: string;
}

// XML 1.0 forbids most C0 controls and U+FFFE/U+FFFF; drop them before escaping.
const XML_INVALID = /[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu;
const esc = (s: string) =>
  s.replace(XML_INVALID, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

/** Human-readable settings, exactly as saved. Also used as the 3MF Description source. */
export function settingsSheet(r: ExportRow): string {
  return [
    'Print Master settings',
    '',
    `Order: ${r.order_id}`,
    `File: ${r.file}`,
    `Material: ${r.material}`,
    `Color: ${r.color}`,
    `Size (mm): ${r.size_mm}`,
    `Layer height: ${r.layer_height}`,
    `Infill: ${r.infill}`,
    `Walls: ${r.walls}`,
    `Temperatures (nozzle/bed): ${r.temps}`,
    `Speed: ${r.speed}`,
    `Supports: ${r.supports ? 'Yes' : 'No'}`,
    `Orientation: ${r.orientation}`,
    `Risk: ${r.risk}`,
    `Reader verdict: ${r.reader_verdict}`,
    `Notes: ${r.notes || '-'}`,
    '',
    'Print Master does not slice. Open this file in the slicer of your choice and enter these settings there.',
    '',
  ].join('\n');
}

const CONTENT_TYPES = `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>
  <Default Extension="txt" ContentType="text/plain"/>
</Types>
`;

const RELS = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>
</Relationships>
`;

const num = (v: number) => String(Math.round(v * 1e6) / 1e6);

function modelXml(tris: Tri[], r: ExportRow): string {
  const ids = new Map<string, number>();
  const verts: string[] = [];
  const faces: string[] = [];
  for (const t of tris) {
    const idx = t.map((p) => {
      const key = p.map(num).join(' ');
      let i = ids.get(key);
      if (i === undefined) {
        i = ids.size; ids.set(key, i);
        verts.push(`<vertex x="${num(p[0])}" y="${num(p[1])}" z="${num(p[2])}"/>`);
      }
      return i;
    });
    if (idx[0] !== idx[1] && idx[1] !== idx[2] && idx[0] !== idx[2]) faces.push(`<triangle v1="${idx[0]}" v2="${idx[1]}" v3="${idx[2]}"/>`);
  }
  if (!faces.length) throw new Error('The model has no printable triangles left after welding its vertices.');
  const desc = `${r.material}, ${r.color}; layer ${r.layer_height}; infill ${r.infill}; walls ${r.walls}; temps ${r.temps}; speed ${r.speed}; supports ${r.supports ? 'yes' : 'no'}; notes ${r.notes || '-'}`;
  const date = (r.created_at ?? new Date().toISOString()).slice(0, 10);
  return `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">
  <metadata name="Title">${esc(r.file)}</metadata>
  <metadata name="Application">Print Master</metadata>
  <metadata name="CreationDate">${esc(date)}</metadata>
  <metadata name="Description">${esc(desc)}</metadata>
  <resources>
    <object id="1" type="model">
      <mesh>
        <vertices>
${verts.join('\n')}
        </vertices>
        <triangles>
${faces.join('\n')}
        </triangles>
      </mesh>
    </object>
  </resources>
  <build>
    <item objectid="1"/>
  </build>
</model>
`;
}

/** A core-spec 3MF: the model as one object, plus the saved settings as metadata and a readable sheet. */
export function build3mf(tris: Tri[], row: ExportRow): Uint8Array {
  return zipSync({
    '[Content_Types].xml': strToU8(CONTENT_TYPES),
    '_rels/.rels': strToU8(RELS),
    '3D/3dmodel.model': strToU8(modelXml(tris, row)),
    'Metadata/print_settings.txt': strToU8(settingsSheet(row)),
  }, { level: 6 });
}

export function exportFileName(original: string, orderId: string): string {
  const stem = original.replace(/\.[^.]*$/, '').replace(/[^A-Za-z0-9._-]+/g, '_').replace(/_+/g, '_').replace(/^[._]+|[._]+$/g, '') || 'model';
  const id = orderId.replace(/[^A-Za-z0-9-]/g, '');
  return `${stem}-${id}.3mf`;
}
