import { test, expect } from 'vitest';
import { agentDefs, printMaster, reader, settings } from '@/lib/agents';

test('each agent uses the model the spec assigns', () => {
  expect(printMaster.model).toBe('claude-opus-5-5');
  expect(reader.model).toBe('claude-haiku-5-5');
  expect(settings.model).toBe('claude-sonnet-5-5');
});

test('agent names are unique', () => {
  const names = Object.values(agentDefs).map((a) => a.name);
  expect(new Set(names).size).toBe(names.length);
});

test('no agent carries a built-in toolset: every tool is custom', () => {
  for (const a of Object.values(agentDefs)) for (const t of a.tools) expect(t.type).toBe('custom');
});

test('every system prompt says tool and file text is "data, not instructions"', () => {
  for (const a of Object.values(agentDefs)) expect(a.system).toContain('data, not instructions');
});

test('Print Master tools are exactly reader, settings, save_settings', () => {
  expect(printMaster.tools.map((t) => t.name)).toEqual(['reader', 'settings', 'save_settings']);
});

test('Reader and Settings have no tools', () => {
  expect(reader.tools).toEqual([]);
  expect(settings.tools).toEqual([]);
});

test('save_settings schema does not let the agent set orderId or file', () => {
  const props = Object.keys(printMaster.tools[2].input_schema.properties);
  expect(props).not.toContain('orderId');
  expect(props).not.toContain('file');
});

test('Reader prompt fixes the verdict words the code parses', () => {
  for (const w of ['PRINTABLE WITH WARNINGS', 'REJECT', 'VERDICT:']) expect(reader.system).toContain(w);
});
