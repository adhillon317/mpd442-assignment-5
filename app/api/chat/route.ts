import { createClaudeClient } from '@/lib/claude/client';
import { createSettingsStore } from '@/lib/db/supabase';
import { handleChat, type SseEvent } from '@/lib/chat/handleChat';
import type { AgentsConfig } from '@/lib/claude/syncAgents';
import agentsConfig from '@/config/agents.json';

export const maxDuration = 300;

const encode = (e: SseEvent) => `event: ${e.event}\ndata: ${JSON.stringify(e.data)}\n\n`;
const json = (status: number, message: string) => Response.json({ message }, { status });

export async function POST(req: Request): Promise<Response> {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return json(400, 'Send the order as multipart form data.');
  }
  const config = agentsConfig as unknown as AgentsConfig;
  if (!config.environmentId) return json(503, 'The agents are not set up yet. Run npm run setup-agents.');

  let events: AsyncGenerator<SseEvent>;
  try {
    events = handleChat(form, { client: createClaudeClient() as never, config, store: createSettingsStore() });
  } catch (e) {
    return json(500, e instanceof Error ? e.message : 'Server is not configured.');
  }

  const enc = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const { value, done } = await events.next();
      if (done) controller.close();
      else controller.enqueue(enc.encode(encode(value)));
    },
    async cancel() { await events.return(undefined); },
  });
  return new Response(body, { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive' } });
}
