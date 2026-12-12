import type { MeasureResult } from '@/lib/mesh/measure';

export type AgentRunner = (agent: 'reader' | 'settings', input: string) => Promise<string>;

/** Per-request state the tool handlers share. The model never sees the file, only what these handlers pass on. */
export interface RequestContext {
  orderId: string;
  fileName: string;
  measure: MeasureResult;
  material: string;
  color: string;
  readerReport?: string;
  settingsReport?: string;
  saved: boolean;
}

export type Verdict = 'PRINTABLE' | 'PRINTABLE WITH WARNINGS' | 'REJECT';

/** Read the VERDICT line of a Reader report. Null when it is missing or unrecognised. */
export function parseVerdict(report: string | undefined): Verdict | null {
  const m = /verdict:\s*(printable with warnings|printable|reject)/i.exec(report ?? '');
  return m ? (m[1].toUpperCase() as Verdict) : null;
}
