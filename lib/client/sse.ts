export type ClientEvent = { event: 'progress' | 'message' | 'done' | 'error'; data: string };

/** Parse as many complete SSE frames as `buffer` holds. Returns the events and the unparsed remainder. */
export function parseSse(buffer: string): { events: ClientEvent[]; rest: string } {
  const events: ClientEvent[] = [];
  const parts = buffer.split('\n\n');
  const rest = parts.pop() ?? '';
  for (const part of parts) {
    const ev = /^event: (.+)$/m.exec(part)?.[1];
    const raw = /^data: (.*)$/m.exec(part)?.[1];
    if (!ev || raw === undefined) continue;
    try {
      const data = JSON.parse(raw);
      if (typeof data === 'string') events.push({ event: ev as ClientEvent['event'], data });
    } catch {
      // skip malformed frame
    }
  }
  return { events, rest };
}
