import type { ClaudeClientLike, SessionEvent } from '@/lib/claude/runSession';

/**
 * A fake managed-agents client. `batches[0]` is released when the first user.message is sent;
 * each later batch is released when we send a user.custom_tool_result. With `hang: true`
 * nothing is ever released after the first batch (to test deadlines).
 */
export function fakeClient(batches: SessionEvent[][], opts: { hang?: boolean } = {}) {
  const log: string[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sent: any[] = [];
  const queue: SessionEvent[] = [];
  let wake: (() => void) | null = null;
  let released = 0;
  let closed = false;
  const release = () => {
    if (opts.hang && released > 0) return;
    const b = batches[released++];
    if (b) { queue.push(...b); wake?.(); }
  };
  const client: ClaudeClientLike = {
    beta: {
      sessions: {
        create: async (p) => { log.push('create'); sent.push({ create: p }); return { id: 'sess_1' }; },
        events: {
          stream: async () => {
            log.push('stream');
            return {
              [Symbol.asyncIterator]() {
                return {
                  async next() {
                    while (!queue.length && !closed) await new Promise<void>((r) => (wake = r));
                    if (closed && !queue.length) return { value: undefined, done: true as const };
                    return { value: queue.shift()!, done: false as const };
                  },
                  async return() { closed = true; wake?.(); return { value: undefined, done: true as const }; },
                };
              },
            };
          },
          send: async (_id, { events }) => {
            for (const e of events) {
              log.push('send:' + e.type);
              sent.push(e);
              if (e.type === 'user.message' || e.type === 'user.custom_tool_result') release();
            }
            return {};
          },
        },
      },
    },
  };
  return { client, log, sent };
}

export const msg = (text: string): SessionEvent => ({ type: 'agent.message', content: [{ type: 'text', text }] });
export const toolUse = (id: string, name: string, input: unknown = {}): SessionEvent => ({ type: 'agent.custom_tool_use', id, name, input });
export const idle = (reason: string): SessionEvent => ({ type: 'session.status_idle', stop_reason: { type: reason } });

/** Serves several sessions: the script for a session is chosen by the agent id it is created with. */
export function multiClient(scripts: Record<string, SessionEvent[][]>) {
  const created: string[] = [];
  const inner = new Map<string, ReturnType<typeof fakeClient>>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sent: any[] = [];
  const client: ClaudeClientLike = {
    beta: {
      sessions: {
        create: async (p) => {
          const id = `${p.agent}#${created.length}`;
          created.push(p.agent);
          inner.set(id, fakeClient(scripts[p.agent] ?? [[idle('end_turn')]]));
          return { id };
        },
        events: {
          stream: (id) => inner.get(id)!.client.beta.sessions.events.stream(id),
          send: (id, p) => {
            sent.push(...p.events.map((e) => ({ session: id, ...e })));
            return inner.get(id)!.client.beta.sessions.events.send(id, p);
          },
        },
      },
    },
  };
  return { client, created, sent };
}
