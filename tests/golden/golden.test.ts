import { describe, test, expect, beforeAll } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { handleChat, type SseEvent } from '@/lib/chat/handleChat';
import type { SettingsStore, StoredRow } from '@/lib/tools/saveSettings';
import { boxTris, cubeTris, toBinaryStl } from '../fixtures/builders';

const live = process.env.LIVE === '1';
try { process.loadEnvFile('.env.local'); } catch { /* handled by createClaudeClient */ }

async function run(file: File, message: string) {
  const { createClaudeClient } = await import('@/lib/claude/client');
  const config = (await import('@/config/agents.json')).default as never;
  const rows: StoredRow[] = [];
  const store: SettingsStore = { insert: async (r) => { rows.push(r); }, recent: async () => rows };
  const form = new FormData();
  form.set('file', file);
  form.set('message', message);
  form.set('sessionId', 'golden');
  const events: SseEvent[] = [];
  for await (const e of handleChat(form, { client: createClaudeClient() as never, config, store })) events.push(e);
  const reply = events.find((e) => e.event === 'message')?.data ?? '';
  console.log(`\n=== ${file.name} ===\n${reply}\nROW: ${JSON.stringify(rows[0] ?? null)}\n`);
  return { events, rows, reply };
}
const lines = (s: string) => s.split('\n').filter((l) => l.trim()).length;
const stl = (tris: ReturnType<typeof cubeTris>, name: string) => new File([new Uint8Array(toBinaryStl(tris))], name);

describe.skipIf(!live)('golden runs (live agents)', () => {
  beforeAll(() => { if (!live) return; });

  test('cube STL: printable, one row, short reply', async () => {
    const r = await run(stl(cubeTris(20), 'cube.stl'), 'Please print this in white PLA.');
    expect(r.events.at(-1)?.event).toBe('done');
    expect(r.rows).toHaveLength(1);
    expect(r.rows[0].readerVerdict).toMatch(/PRINTABLE/);
    expect(lines(r.reply)).toBeGreaterThanOrEqual(3);
    expect(lines(r.reply)).toBeLessThanOrEqual(5);
  });

  test('overhanging slab STL: supports true, one row', async () => {
    const slab = [...boxTris(0, 0, 0, 10, 10, 10), ...boxTris(-10, -10, 10, 30, 30, 2)];
    const r = await run(stl(slab, 'slab.stl'), 'Black PETG please.');
    expect(r.rows).toHaveLength(1);
    expect(r.rows[0].supports).toBe(true);
  });

  const vase = 'tests/fixtures/vase.3mf';
  test.skipIf(!existsSync(vase))('vase 3MF: reads real slicer geometry, one row', async () => {
    const r = await run(new File([new Uint8Array(readFileSync(vase))], 'Vase(5).3mf'), 'Print this vase in blue PLA.');
    expect(r.rows).toHaveLength(1);
    expect(r.rows[0].sizeMm).toMatch(/95/);
  });
});
