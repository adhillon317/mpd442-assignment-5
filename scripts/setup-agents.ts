// Creates (or updates) the environment and the three agents, then writes their IDs to config/agents.json.
// Run once after `npx vercel env pull`:  npx tsx scripts/setup-agents.ts
import { writeFileSync } from 'node:fs';
import { createClaudeClient } from '../lib/claude/client';
import { syncAgents, type SyncClient } from '../lib/claude/syncAgents';
import { agentDefs } from '../lib/agents';

try {
  process.loadEnvFile('.env.local');
} catch {
  // no .env.local: createClaudeClient() explains what is missing
}

const client = createClaudeClient() as unknown as SyncClient;
const config = await syncAgents(client, agentDefs);
writeFileSync('config/agents.json', JSON.stringify(config, null, 2) + '\n');
console.log('Wrote config/agents.json', config);
