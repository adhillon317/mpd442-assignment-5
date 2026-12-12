import { parseVerdict, type AgentRunner, type RequestContext } from './context';

export function settingsTool(
  ctx: RequestContext,
  run: AgentRunner,
): (input: { material?: string; color?: string; notes?: string }) => Promise<string> {
  return async (input) => {
    if (ctx.settingsReport) return ctx.settingsReport; // each helper runs once per request
    if (!ctx.readerReport) return 'Error: call reader first. Settings needs the Reader report.';
    if (parseVerdict(ctx.readerReport) === 'REJECT') return 'No settings: the Reader rejected this model.';
    const payload = {
      readerReport: ctx.readerReport,
      material: input.material?.trim() || ctx.material,
      color: input.color?.trim() || ctx.color,
      notes: input.notes ?? '',
    };
    ctx.settingsReport = await run('settings', JSON.stringify(payload));
    return ctx.settingsReport;
  };
}
