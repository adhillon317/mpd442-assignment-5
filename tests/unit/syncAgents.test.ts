import { test, expect } from 'vitest';
import { syncAgents, type SyncClient } from '@/lib/claude/syncAgents';
import { agentDefs } from '@/lib/agents';

function fake(existing: Array<{ id: string; name: string; model: { id: string }; system: string | null; tools: unknown[] }> = []) {
  const calls: string[] = [];
  const client: SyncClient = {
    beta: {
      agents: {
        list: () => (async function* () { for (const a of existing) yield a; })(),
        create: async (p) => { calls.push('create:' + p.name); return { id: 'agent_' + p.name }; },
        update: async (id) => { calls.push('update:' + id); return { id }; },
      },
      environments: {
        list: () => (async function* () { })(),
        create: async (p) => { calls.push('env:' + p.name); return { id: 'env_1' }; },
      },
    },
  };
  return { client, calls };
}

test('creates the environment and all three agents when none exist', async () => {
  const { client, calls } = fake();
  const cfg = await syncAgents(client, agentDefs);
  expect(calls.filter((c) => c.startsWith('create:'))).toHaveLength(3);
  expect(calls).toContain('env:print-master-env');
  expect(cfg.environmentId).toBe('env_1');
  expect(cfg.agents.printMaster).toBe('agent_print-master');
});

test('does nothing to an agent that already matches', async () => {
  const existing = Object.values(agentDefs).map((d) => ({ id: 'id_' + d.name, name: d.name, model: { id: d.model }, system: d.system, tools: d.tools }));
  const { client, calls } = fake(existing);
  const cfg = await syncAgents(client, agentDefs);
  expect(calls.filter((c) => c.startsWith('create:') || c.startsWith('update:'))).toEqual([]);
  expect(cfg.agents.reader).toBe('id_print-master-reader');
});

test('updates an agent whose system prompt changed', async () => {
  const existing = Object.values(agentDefs).map((d) => ({ id: 'id_' + d.name, name: d.name, model: { id: d.model }, system: d.name === 'print-master' ? 'old' : d.system, tools: d.tools }));
  const { client, calls } = fake(existing);
  await syncAgents(client, agentDefs);
  expect(calls.filter((c) => c.startsWith('update:'))).toEqual(['update:id_print-master']);
});
