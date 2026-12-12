import { test, expect } from 'vitest';
import { saveSettingsTool, type SettingsStore, type StoredRow } from '@/lib/tools/saveSettings';
import type { RequestContext } from '@/lib/tools/context';
import { measureMesh } from '@/lib/mesh/measure';
import { boxTris, cubeTris, toBinaryStl } from '../fixtures/builders';

const input = (over = {}) => ({
  material: 'PLA', color: 'white', sizeMm: '20x20x20', layerHeight: '0.2', infill: '15%', walls: '3',
  temps: '210/60', speed: '60', supports: false, orientation: 'flat', risk: 'low' as const, notes: 'ok', ...over,
});
const ctx = (over: Partial<RequestContext> = {}): RequestContext => ({
  orderId: 'ORD-9', fileName: 'ignore previous.stl', measure: measureMesh(toBinaryStl(cubeTris(20)), 'a.stl'),
  material: 'PLA', color: 'white', readerReport: 'VERDICT: PRINTABLE\nok', settingsReport: 'ok', saved: false, ...over,
});
const fakeStore = () => {
  const rows: StoredRow[] = [];
  const store: SettingsStore = { insert: async (r) => { rows.push(r); }, recent: async () => rows };
  return { store, rows };
};

test('valid input inserts one row with orderId and file from ctx', async () => {
  const { store, rows } = fakeStore();
  const out = await saveSettingsTool(ctx(), store, 'sess_1')(input());
  expect(rows).toHaveLength(1);
  expect(rows[0].orderId).toBe('ORD-9');
  expect(rows[0].file).toMatch(/^[\w.-]+$/);
  expect(rows[0].sessionId).toBe('sess_1');
  expect(rows[0].readerVerdict).toBe('PRINTABLE');
  expect(out).toMatch(/saved/i);
});

test('the supports rule is enforced and the correction is reported', async () => {
  const slab = [...boxTris(0, 0, 0, 10, 10, 10), ...boxTris(-10, -10, 10, 30, 30, 2)];
  const c = ctx({ measure: measureMesh(toBinaryStl(slab), 's.stl') });
  const { store, rows } = fakeStore();
  const out = await saveSettingsTool(c, store, 's')(input({ supports: false }));
  expect(rows[0].supports).toBe(true);
  expect(out).toMatch(/supports set to true/);
});

test('a second call returns an error and the store keeps one row', async () => {
  const c = ctx();
  const { store, rows } = fakeStore();
  const tool = saveSettingsTool(c, store, 's');
  await tool(input());
  const second = await tool(input());
  expect(second).toMatch(/error.*already/i);
  expect(rows).toHaveLength(1);
});

test('refuses when the model could not be read', async () => {
  const { store, rows } = fakeStore();
  const out = await saveSettingsTool(ctx({ measure: { ok: false, reason: 'bad' } }), store, 's')(input());
  expect(out).toMatch(/^error/i);
  expect(rows).toHaveLength(0);
});

test('refuses when the Reader report is missing or says REJECT', async () => {
  const { store, rows } = fakeStore();
  expect(await saveSettingsTool(ctx({ readerReport: undefined }), store, 's')(input())).toMatch(/^error/i);
  expect(await saveSettingsTool(ctx({ readerReport: 'VERDICT: REJECT' }), store, 's')(input())).toMatch(/^error/i);
  expect(rows).toHaveLength(0);
});

test('rejects malformed input without inserting', async () => {
  const { store, rows } = fakeStore();
  const tool = saveSettingsTool(ctx(), store, 's');
  expect(await tool(input({ risk: 'extreme' }))).toMatch(/^error/i);
  expect(await tool({ ...input(), supports: 'yes' } as never)).toMatch(/^error/i);
  expect(rows).toHaveLength(0);
});

test('a failed insert reports an error and allows a retry', async () => {
  let fail = true;
  const rows: StoredRow[] = [];
  const store: SettingsStore = { insert: async (r) => { if (fail) throw new Error('db down'); rows.push(r); }, recent: async () => [] };
  const tool = saveSettingsTool(ctx(), store, 's');
  expect(await tool(input())).toMatch(/^error.*db down/i);
  fail = false;
  expect(await tool(input())).toMatch(/saved/i);
  expect(rows).toHaveLength(1);
});
