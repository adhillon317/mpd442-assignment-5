import { test, expect } from 'vitest';
import { runSession } from '@/lib/claude/runSession';
import { fakeClient, msg, toolUse, idle } from '../fixtures/fakeClaude';

const base = { agentId: 'agent_1', environmentId: 'env_1', text: 'hi', budgetCents: 50, deadlineMs: 2000 };
const noTools = async () => 'ok';

test('plain end_turn returns the agent message text', async () => {
  const { client } = fakeClient([[msg('Hello there'), idle('end_turn')]]);
  const r = await runSession(client, { ...base, onToolUse: noTools });
  expect(r.text).toBe('Hello there');
  expect(r.stopReason).toBe('end_turn');
  expect(r.toolCalls).toBe(0);
  expect(r.sessionId).toBe('sess_1');
});

test('the stream is opened before the first message is sent', async () => {
  const { client, log } = fakeClient([[idle('end_turn')]]);
  await runSession(client, { ...base, onToolUse: noTools });
  expect(log.indexOf('stream')).toBeGreaterThan(-1);
  expect(log.indexOf('stream')).toBeLessThan(log.indexOf('send:user.message'));
});

test('a custom tool use calls the handler and answers with the same id', async () => {
  const { client, sent } = fakeClient([[toolUse('tu_1', 'reader', { a: 1 }), idle('requires_action')], [msg('done'), idle('end_turn')]]);
  const seen: unknown[] = [];
  const r = await runSession(client, { ...base, onToolUse: async (n, i) => { seen.push([n, i]); return 'REPORT'; } });
  expect(seen).toEqual([['reader', { a: 1 }]]);
  const res = sent.find((e) => e.type === 'user.custom_tool_result');
  expect(res.custom_tool_use_id).toBe('tu_1');
  expect(res.content[0].text).toBe('REPORT');
  expect(res.is_error).toBeFalsy();
  expect(r.text).toBe('done');
  expect(r.toolCalls).toBe(1);
});

test('only the text after the last tool call is the final reply', async () => {
  const { client } = fakeClient([[msg('let me check'), toolUse('t', 'reader'), idle('requires_action')], [msg('final answer'), idle('end_turn')]]);
  expect((await runSession(client, { ...base, onToolUse: noTools })).text).toBe('final answer');
});

test('a handler that throws sends an error result and the run continues', async () => {
  const { client, sent } = fakeClient([[toolUse('t', 'reader'), idle('requires_action')], [msg('sorry'), idle('end_turn')]]);
  const r = await runSession(client, { ...base, onToolUse: async () => { throw new Error('boom'); } });
  const res = sent.find((e) => e.type === 'user.custom_tool_result');
  expect(res.is_error).toBe(true);
  expect(res.content[0].text).toContain('boom');
  expect(r.stopReason).toBe('end_turn');
});

test('the 7th tool call is answered with an error and the session is interrupted', async () => {
  const batches = Array.from({ length: 8 }, (_, i) => [toolUse('t' + i, 'reader'), idle('requires_action')]);
  const { client, sent } = fakeClient(batches);
  let handled = 0;
  const r = await runSession(client, { ...base, onToolUse: async () => { handled++; return 'x'; } });
  expect(handled).toBe(6);
  const results = sent.filter((e) => e.type === 'user.custom_tool_result');
  expect(results[6].is_error).toBe(true);
  expect(sent.some((e) => e.type === 'user.interrupt')).toBe(true);
  expect(r.stopReason).toBe('tool_limit');
});

test('past the deadline an interrupt is sent and stopReason is timeout', async () => {
  const { client, sent } = fakeClient([[msg('thinking')]], { hang: true });
  const r = await runSession(client, { ...base, deadlineMs: 50, onToolUse: noTools });
  expect(r.stopReason).toBe('timeout');
  expect(sent.some((e) => e.type === 'user.interrupt')).toBe(true);
});

test('budget_reached is reported as the stop reason', async () => {
  const { client } = fakeClient([[msg('partial'), idle('budget_reached')]]);
  expect((await runSession(client, { ...base, onToolUse: noTools })).stopReason).toBe('budget_reached');
});

test('the session is created with the agent, environment and budget', async () => {
  const { client, sent } = fakeClient([[idle('end_turn')]]);
  await runSession(client, { ...base, onToolUse: noTools });
  expect(sent[0].create).toEqual({ agent: 'agent_1', environment_id: 'env_1', budget: { type: 'limit', max_list_cost: { amount: '50', currency: 'USD' } } });
});

test('a truly hung stream (async generator whose return() queues behind next()) still times out promptly', async () => {
  async function* hung() { await new Promise(() => {}); yield { type: 'agent.message' }; }
  const sent: unknown[] = [];
  const client = {
    beta: { sessions: {
      create: async () => ({ id: 's' }),
      events: { stream: async () => hung(), send: async (_id: string, { events }: { events: unknown[] }) => { sent.push(...events); return {}; } },
    } },
  } as unknown as Parameters<typeof runSession>[0];
  const t0 = Date.now();
  const r = await runSession(client, { ...base, deadlineMs: 50, onToolUse: noTools });
  expect(r.stopReason).toBe('timeout');
  expect(Date.now() - t0).toBeLessThan(1000);
});
