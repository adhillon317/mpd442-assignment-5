// TEMPORARY one-off: creates or updates the environment and the three agents using the deployed
// function's own Vercel sign-in, then returns the IDs to commit in config/agents.json.
// Idempotent. Delete this route once config/agents.json is committed.
import { connection } from 'next/server';
import { createClaudeClient } from '@/lib/claude/client';
import { syncAgents, type SyncClient } from '@/lib/claude/syncAgents';
import { agentDefs } from '@/lib/agents';

export const maxDuration = 120;

export async function GET(): Promise<Response> {
  await connection();
  try {
    const config = await syncAgents(createClaudeClient() as unknown as SyncClient, agentDefs);
    return Response.json(config);
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
