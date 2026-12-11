import { test, expect } from 'vitest';
import { handleChat, type SseEvent } from '@/lib/chat/handleChat';
import type { SettingsStore, StoredRow } from '@/lib/tools/saveSettings';
import { cubeTris, toBinaryStl } from '../fixtures/builders';
import { multiClient, msg, toolUse, idle } from '../fixtures/fakeClaude';

const config = { environmentId: 'env', agents: { printMaster: 'PM', reader: 'RD', settings: 'ST' } };
const fakeStore = () => {
  const rows: StoredRow[] = [];
  const store: SettingsStore = { insert: async (r) => { rows.push(r); }, recent: async () => rows };
  return { store, rows };
};
const collect = async (it: AsyncIterable<SseEvent>) => { const out: SseEvent[] = []; for await (const e of it) out.push(e); return out; };
const form = (file?: File, message = 'print this in red PLA') => {
  const f = new FormData();
  f.set('message', message);
  f.set('sessionId', 'browser-1');
  if (file) f.set('file', file);
  return f;
};
const cubeFile = () => new File([new Uint8Array(toBinaryStl(cubeTris(20)))], 'cube.stl');

const happyScripts = {
  PM: [
    [toolUse('t1', 'reader'), idle('requires_action')],
    [toolUse('t2', 'settings', { material: 'PLA', color: 'red' }), idle('requires_action')],
    [toolUse('t3', 'save_settings', { material: 'PLA', color: 'red', sizeMm: '20x20x20', layerHeight: '0.2', infill: '15%', walls: '3', temps: '210/60', speed: '60', supports: false, orientation: 'flat', risk: 'low', notes: 'easy' }), idle('requires_action')],
    [msg('Your red PLA cube will print fine.'), idle('end_turn')],
  ],
  RD: [[msg('VERDICT: PRINTABLE\nFile: cube.stl'), idle('end_turn')]],
  ST: [[msg('Layer height: 0.2'), idle('end_turn')]],
};

test('an upload over 4 MB yields one 413 error and starts no session', async () => {
  const { client, created } = multiClient(happyScripts);
  const { store } = fakeStore();
  const big = new File([new Uint8Array(4 * 1024 * 1024 + 1)], 'big.stl');
  const events = await collect(handleChat(form(big), { client, config, store }));
  expect(events).toHaveLength(1);
  expect(events[0].event).toBe('error');
  expect(JSON.parse(events[0].data).status).toBe(413);
  expect(created).toEqual([]);
});

test('no file: Print Master is told so and no helper or save runs', async () => {
  const { client, created, sent } = multiClient({ PM: [[msg('Please attach an STL, OBJ or 3MF file.'), idle('end_turn')]] });
  const { store, rows } = fakeStore();
  const events = await collect(handleChat(form(undefined), { client, config, store }));
  expect(created).toEqual(['PM']);
  expect(sent.find((e) => e.type === 'user.message').content[0].text).toMatch(/no file attached/i);
  expect(rows).toHaveLength(0);
  expect(events.map((e) => e.event)).toContain('message');
});

test('happy path: progress, then message, then done, and one row stored', async () => {
  const { client } = multiClient(happyScripts);
  const { store, rows } = fakeStore();
  const events = await collect(handleChat(form(cubeFile()), { client, config, store }));
  const names = events.map((e) => e.event);
  expect(names.filter((n) => n === 'progress').length).toBeGreaterThanOrEqual(2);
  expect(names.indexOf('message')).toBeGreaterThan(names.lastIndexOf('progress'));
  expect(names[names.length - 1]).toBe('done');
  expect(events.find((e) => e.event === 'message')!.data).toContain('red PLA cube');
  expect(rows).toHaveLength(1);
  expect(rows[0].sessionId).toBe('browser-1');
  expect(rows[0].color).toBe('red');
});

test('a failure inside the runner becomes an error event, not a thrown response', async () => {
  const { client } = multiClient(happyScripts);
  client.beta.sessions.create = async () => { throw new Error('upstream exploded'); };
  const { store } = fakeStore();
  const events = await collect(handleChat(form(cubeFile()), { client, config, store }));
  expect(events[events.length - 1].event).toBe('error');
  expect(events[events.length - 1].data).toContain('upstream exploded');
});

test('an unreadable model still runs Print Master but nothing is saved', async () => {
  const scripts = { ...happyScripts, PM: [[toolUse('t1', 'reader'), idle('requires_action')], [msg('Sorry, that file is unreadable.'), idle('end_turn')]] };
  const { client, created } = multiClient(scripts);
  const { store, rows } = fakeStore();
  const bad = new File([new Uint8Array([1, 2, 3, 4])], 'bad.stl');
  const events = await collect(handleChat(form(bad), { client, config, store }));
  expect(created).toEqual(['PM']); // reader handler short-circuits: no Reader session
  expect(rows).toHaveLength(0);
  expect(events[events.length - 1].event).toBe('done');
});
