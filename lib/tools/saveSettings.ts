import type { SettingsRow } from '@/lib/types';
import { parseVerdict, type RequestContext } from './context';
import { sanitizeFileName, validateSettings } from './validate';

export type StoredRow = SettingsRow & { sessionId: string; measurements: unknown; readerVerdict: string };
export interface SettingsStore {
  insert(row: StoredRow): Promise<void>;
  recent(limit: number): Promise<unknown[]>;
}
type Input = Omit<SettingsRow, 'orderId' | 'file'>;

const STRINGS = ['material', 'color', 'sizeMm', 'layerHeight', 'infill', 'walls', 'temps', 'speed', 'orientation', 'notes'] as const;

function checkInput(i: Partial<Input>): string | null {
  for (const k of STRINGS) if (typeof i[k] !== 'string') return `field "${k}" must be a string`;
  if (typeof i.supports !== 'boolean') return 'field "supports" must be true or false';
  if (!['low', 'medium', 'high'].includes(i.risk as string)) return 'field "risk" must be low, medium or high';
  return null;
}

export function saveSettingsTool(ctx: RequestContext, store: SettingsStore, sessionId: string): (input: Input) => Promise<string> {
  return async (input) => {
    if (ctx.saved) return 'Error: a settings row was already saved for this order. Do not save again.';
    if (!ctx.measure.ok) return `Error: the model could not be read (${ctx.measure.reason}); nothing was saved.`;
    const verdict = parseVerdict(ctx.readerReport);
    if (!verdict) return 'Error: no Reader verdict yet. Call reader and settings first; nothing was saved.';
    if (verdict === 'REJECT') return 'Error: the Reader rejected this model; nothing was saved.';
    const problem = checkInput(input ?? {});
    if (problem) return `Error: invalid input, ${problem}. Nothing was saved.`;

    const { row, corrections } = validateSettings(ctx.measure.measurements, {
      ...input, orderId: ctx.orderId, file: sanitizeFileName(ctx.fileName),
    });
    ctx.saved = true; // claim first so a repeated call cannot double insert
    try {
      await store.insert({ ...row, sessionId, measurements: ctx.measure.measurements, readerVerdict: verdict });
    } catch (e) {
      ctx.saved = false;
      return `Error: could not save the row (${e instanceof Error ? e.message : String(e)}).`;
    }
    return `Saved settings for order ${ctx.orderId}.` + (corrections.length ? ` Corrections applied: ${corrections.join(' ')}` : '');
  };
}
