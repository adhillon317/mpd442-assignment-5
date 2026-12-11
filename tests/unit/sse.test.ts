import { test, expect } from 'vitest';
import { parseSse } from '@/lib/client/sse';

const frame = (event: string, data: unknown) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;

test('parses frames and decodes the JSON string payload', () => {
  const { events, rest } = parseSse(frame('progress', 'Reading your model...') + frame('message', 'Line one\nLine two'));
  expect(events).toEqual([
    { event: 'progress', data: 'Reading your model...' },
    { event: 'message', data: 'Line one\nLine two' },
  ]);
  expect(rest).toBe('');
});

test('keeps an incomplete trailing frame in rest for the next chunk', () => {
  const full = frame('progress', 'A');
  const { events, rest } = parseSse(full + 'event: progress\ndata: "B');
  expect(events).toHaveLength(1);
  expect(rest).toBe('event: progress\ndata: "B');
  expect(parseSse(rest + '"\n\n').events).toEqual([{ event: 'progress', data: 'B' }]);
});

test('a frame split in the middle of the blank line still parses once complete', () => {
  const a = parseSse('event: done\ndata: "{}"\n');
  expect(a.events).toEqual([]);
  expect(parseSse(a.rest + '\n').events).toEqual([{ event: 'done', data: '{}' }]);
});

test('ignores malformed frames instead of throwing', () => {
  expect(parseSse('event: progress\ndata: not-json\n\n').events).toEqual([]);
});
