import { connection } from 'next/server';
import { createClaudeClient } from '@/lib/claude/client';
import { syncAgents, type SyncClient } from '@/lib/claude/syncAgents';
import { agentDefs } from '@/lib/agents';

// TEMPORARY: runs agent setup on Vercel (OIDC). Delete after use.
export async function GET(req: Request) {
  await connection();
  if (new URL(req.url).searchParams.get('go') !== 'settings-sonnet-1211') return new Response('no', { status: 404 });
  const config = await syncAgents(createClaudeClient() as unknown as SyncClient, agentDefs);
  return Response.json(config);
}
