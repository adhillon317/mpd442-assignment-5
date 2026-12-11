import type { AgentDef } from '@/lib/agents/types';

export const ENV_NAME = 'print-master-env';

interface Existing { id: string; name: string; model: { id: string } | string; system: string | null; tools: unknown[] }
type Defs = Record<'printMaster' | 'reader' | 'settings', AgentDef>;

/** The slice of the Anthropic client that setup needs, so tests can pass a fake. */
export interface SyncClient {
  beta: {
    agents: {
      list(): AsyncIterable<Existing>;
      create(p: { name: string; model: string; system: string; tools: AgentDef['tools'] }): Promise<{ id: string }>;
      update(id: string, p: { model: string; system: string; tools: AgentDef['tools'] }): Promise<{ id: string }>;
    };
    environments: {
      list(): AsyncIterable<{ id: string; name: string }>;
      create(p: { name: string; config: { type: 'cloud'; networking: { type: 'limited' } } }): Promise<{ id: string }>;
    };
  };
}

export interface AgentsConfig { environmentId: string; agents: Record<keyof Defs, string> }

const modelId = (m: Existing['model']) => (typeof m === 'string' ? m : m.id);

/** Create or update the environment and the three agents by name. Idempotent. */
export async function syncAgents(client: SyncClient, defs: Defs): Promise<AgentsConfig> {
  let environmentId: string | undefined;
  for await (const e of client.beta.environments.list()) if (e.name === ENV_NAME) environmentId = e.id;
  if (!environmentId) {
    environmentId = (await client.beta.environments.create({ name: ENV_NAME, config: { type: 'cloud', networking: { type: 'limited' } } })).id;
  }

  const existing = new Map<string, Existing>();
  for await (const a of client.beta.agents.list()) existing.set(a.name, a);

  const agents = {} as Record<keyof Defs, string>;
  for (const key of Object.keys(defs) as (keyof Defs)[]) {
    const d = defs[key];
    const cur = existing.get(d.name);
    if (!cur) {
      agents[key] = (await client.beta.agents.create({ name: d.name, model: d.model, system: d.system, tools: d.tools })).id;
    } else {
      const same = modelId(cur.model) === d.model && cur.system === d.system && JSON.stringify(cur.tools) === JSON.stringify(d.tools);
      if (!same) await client.beta.agents.update(cur.id, { model: d.model, system: d.system, tools: d.tools });
      agents[key] = cur.id;
    }
  }
  return { environmentId, agents };
}
