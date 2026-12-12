// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface SessionEvent { type: string; [k: string]: any }

/** The slice of the Anthropic client that runSession needs, so tests can pass a fake. */
export interface ClaudeClientLike {
  beta: {
    sessions: {
      create(p: { agent: string; environment_id: string; budget: unknown }): Promise<{ id: string }>;
      events: {
        stream(sessionId: string): Promise<AsyncIterable<SessionEvent>>;
        send(sessionId: string, p: { events: SessionEvent[] }): Promise<unknown>;
      };
    };
  };
}

export interface RunOptions {
  agentId: string;
  environmentId: string;
  text: string;
  onToolUse: (name: string, input: unknown) => Promise<unknown>;
  onEvent?: (e: { type: 'message' | 'tool'; text: string }) => void;
  budgetCents: number;
  deadlineMs: number;
  maxToolCalls?: number;
}
export interface RunResult { text: string; sessionId: string; stopReason: string; toolCalls: number }

const asText = (v: unknown) => (typeof v === 'string' ? v : JSON.stringify(v));

/** Run one managed-agent session turn: stream events, answer custom tool calls, stop on idle, tool cap or deadline. */
export async function runSession(client: ClaudeClientLike, opts: RunOptions): Promise<RunResult> {
  const maxCalls = opts.maxToolCalls ?? 6;
  const started = Date.now();
  const { sessions } = client.beta;

  const session = await sessions.create({
    agent: opts.agentId,
    environment_id: opts.environmentId,
    budget: { type: 'limit', max_list_cost: { amount: String(opts.budgetCents), currency: 'USD' } },
  });
  const stream = await sessions.events.stream(session.id); // open before sending, or early events are missed
  const it = stream[Symbol.asyncIterator]();
  const send = (events: SessionEvent[]) => sessions.events.send(session.id, { events });
  const interrupt = () => send([{ type: 'user.interrupt' }]).catch(() => undefined);

  await send([{ type: 'user.message', content: [{ type: 'text', text: opts.text }] }]);

  let text = '';
  let toolCalls = 0;
  let stopReason = 'stream_ended';
  try {
    for (;;) {
      const remaining = opts.deadlineMs - (Date.now() - started);
      let timer: ReturnType<typeof setTimeout> | undefined;
      const timeout = new Promise<'timeout'>((r) => { timer = setTimeout(() => r('timeout'), Math.max(0, remaining)); });
      const next = await Promise.race([it.next(), timeout]);
      clearTimeout(timer);
      if (next === 'timeout') { await interrupt(); stopReason = 'timeout'; break; }
      if (next.done) break;
      const e = next.value;

      if (e.type === 'agent.message') {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const t = (e.content ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.text).join('');
        if (t) { text += (text ? '\n' : '') + t; opts.onEvent?.({ type: 'message', text: t }); }
      } else if (e.type === 'agent.custom_tool_use') {
        toolCalls++;
        text = ''; // the final reply is what the agent says after its last tool call
        if (toolCalls > maxCalls) {
          await send([{ type: 'user.custom_tool_result', custom_tool_use_id: e.id, is_error: true, content: [{ type: 'text', text: 'Tool call limit reached. Stop and answer with what you have.' }] }]);
          await interrupt();
          stopReason = 'tool_limit';
          break;
        }
        opts.onEvent?.({ type: 'tool', text: e.name });
        let result: unknown;
        let isError = false;
        try { result = await opts.onToolUse(e.name, e.input); }
        catch (err) { isError = true; result = { error: err instanceof Error ? err.message : String(err) }; }
        await send([{ type: 'user.custom_tool_result', custom_tool_use_id: e.id, ...(isError ? { is_error: true } : {}), content: [{ type: 'text', text: asText(result) }] }]);
      } else if (e.type === 'session.status_idle') {
        const reason = e.stop_reason?.type ?? 'end_turn';
        if (reason === 'requires_action') continue; // waiting on our tool results
        stopReason = reason;
        break;
      } else if (e.type === 'session.status_terminated' || e.type === 'session.error') {
        stopReason = e.type === 'session.error' ? 'error' : 'terminated';
        break;
      }
    }
  } finally {
    // Do not await: on a hung stream return() queues behind the pending next() and would hold us past the deadline.
    (stream as { controller?: AbortController }).controller?.abort();
    void Promise.resolve(it.return?.()).catch(() => undefined);
  }
  return { text, sessionId: session.id, stopReason, toolCalls };
}
