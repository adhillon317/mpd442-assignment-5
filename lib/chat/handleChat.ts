import { measureMesh, type MeasureResult } from '@/lib/mesh/measure';
import { runSession, type ClaudeClientLike } from '@/lib/claude/runSession';
import type { AgentsConfig } from '@/lib/claude/syncAgents';
import { readerTool } from '@/lib/tools/reader';
import { settingsTool } from '@/lib/tools/settings';
import { saveSettingsTool, type SettingsStore } from '@/lib/tools/saveSettings';
import type { AgentRunner, RequestContext } from '@/lib/tools/context';
import { applyDefaults, sanitizeFileName } from '@/lib/tools/validate';
import { isOutOfMoney } from './outOfMoney';

export type SseEvent = { event: 'progress' | 'message' | 'done' | 'error'; data: string };
export interface ChatDeps { client: ClaudeClientLike; config: AgentsConfig; store: SettingsStore }

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
export const DEADLINE_MS = 240_000;
const HELPER_BUDGET_CENTS = 5;
const MAIN_BUDGET_CENTS = 50;
const HELPER_MAX_MS = 60_000;

const PROGRESS: Record<string, string> = { reader: 'Reading your model...', settings: 'Choosing print settings...', save_settings: 'Saving your settings...' };
const err = (message: string, status?: number, code?: string): SseEvent => ({ event: 'error', data: JSON.stringify({ message, ...(status ? { status } : {}), ...(code ? { code } : {}) }) });

const OUT_OF_MONEY = 'We ran out of money. Print Master is switched off until more budget is added.';
// Once the API says the budget is gone, stop calling it (per server instance, until it restarts).
let outOfMoney = false;
export function resetSpendLatch(): void { outOfMoney = false; }
const moneyErr = (): SseEvent => err(OUT_OF_MONEY, 402, 'out_of_money');

/** Handle one chat request and stream events. Never throws: failures become `error` events. */
export async function* handleChat(form: FormData, deps: ChatDeps): AsyncGenerator<SseEvent> {
  const started = Date.now();
  const queue: SseEvent[] = [];
  let wake: (() => void) | null = null;
  const push = (e: SseEvent) => { queue.push(e); wake?.(); };

  if (outOfMoney) { yield moneyErr(); return; }
  try {
    const file = form.get('file');
    const message = String(form.get('message') ?? '').slice(0, 2000);
    const orderId = 'ORD-' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 5).toUpperCase();
    const sessionId = String(form.get('sessionId') ?? '').slice(0, 80) || orderId;

    let measure: MeasureResult = { ok: false, reason: 'No file attached.' };
    let fileName = '';
    if (file instanceof File && file.size > 0) {
      if (file.size > MAX_UPLOAD_BYTES) { yield err('That file is over the 4 MB upload limit. Please send a smaller model.', 413); return; }
      fileName = file.name;
      measure = measureMesh(Buffer.from(await file.arrayBuffer()), fileName);
    }
    const hasFile = fileName !== '';

    const defaults = applyDefaults();
    const ctx: RequestContext = { orderId, fileName, measure, material: defaults.material, color: defaults.color, saved: false };

    const helper: AgentRunner = async (agent, input) => {
      const remaining = DEADLINE_MS - (Date.now() - started);
      const r = await runSession(deps.client, {
        agentId: deps.config.agents[agent], environmentId: deps.config.environmentId, text: input,
        onToolUse: async (name) => { throw new Error(`${agent} has no tool ${name}`); },
        budgetCents: HELPER_BUDGET_CENTS, deadlineMs: Math.max(1000, Math.min(HELPER_MAX_MS, remaining)),
      });
      if (!r.text) throw new Error(`${agent} gave no answer (${r.stopReason})`);
      return r.text;
    };
    const reader = readerTool(ctx, helper);
    const settings = settingsTool(ctx, helper);
    const save = saveSettingsTool(ctx, deps.store, sessionId);

    const text =
      `Order id: ${orderId}\nCustomer message: ${message || '(none)'}\n` +
      (hasFile ? `Attached file: ${sanitizeFileName(fileName)}` : 'No file attached to this message.');

    const main = runSession(deps.client, {
      agentId: deps.config.agents.printMaster, environmentId: deps.config.environmentId, text,
      budgetCents: MAIN_BUDGET_CENTS, deadlineMs: DEADLINE_MS,
      onEvent: (e) => { if (e.type === 'tool' && PROGRESS[e.text]) push({ event: 'progress', data: PROGRESS[e.text] }); },
      onToolUse: async (name, input) => {
        if (name === 'reader') return reader();
        if (name === 'settings') return settings((input ?? {}) as never);
        if (name === 'save_settings') return save(input as never);
        throw new Error(`Unknown tool ${name}`);
      },
    }).then(
      (r) => {
        if (r.stopReason === 'timeout') push(err('This took too long and was stopped. Please try again.'));
        else if (r.stopReason === 'end_turn' || r.text) {
          push({ event: 'message', data: r.text });
          push({ event: 'done', data: JSON.stringify({ orderId, saved: ctx.saved, stopReason: r.stopReason }) });
        } else push(err(`The assistant stopped early (${r.stopReason}).`));
      },
      (e) => { if (isOutOfMoney(e)) { outOfMoney = true; push(moneyErr()); } else push(err(e instanceof Error ? e.message : String(e))); },
    ).finally(() => { queue.push({ event: 'done', data: '__end__' }); wake?.(); });

    push({ event: 'progress', data: hasFile ? 'Measuring your model...' : 'Reading your message...' });
    for (;;) {
      while (!queue.length) await new Promise<void>((r) => (wake = r));
      const e = queue.shift()!;
      if (e.event === 'done' && e.data === '__end__') break;
      yield e;
    }
    await main;
  } catch (e) {
    if (isOutOfMoney(e)) { outOfMoney = true; yield moneyErr(); } else yield err(e instanceof Error ? e.message : String(e));
  }
}
