import { test, expect, beforeEach } from 'vitest';
import { isOutOfMoney } from '@/lib/chat/outOfMoney';
import { handleChat, resetSpendLatch } from '@/lib/chat/handleChat';
import { multiClient } from '../fixtures/fakeClaude';
import { cubeTris, toBinaryStl } from '../fixtures/builders';

const apiErr = (status: number, message: string) => Object.assign(new Error(message), { status });

test('spend-limit style API errors are recognised', () => {
  expect(isOutOfMoney(apiErr(402, 'Payment required'))).toBe(true);
  expect(isOutOfMoney(apiErr(429, 'Fable 5.2 requires usage credits.'))).toBe(true);
  expect(isOutOfMoney(apiErr(400, 'Your credit balance is too low to access the API.'))).toBe(true);
  expect(isOutOfMoney(apiErr(429, 'You have reached your workspace spend limit.'))).toBe(true);
});

test('ordinary failures are not mistaken for running out of money', () => {
  expect(isOutOfMoney(apiErr(429, 'Rate limit exceeded, retry shortly'))).toBe(false);
  expect(isOutOfMoney(apiErr(500, 'Internal error'))).toBe(false);
  expect(isOutOfMoney(new Error('upstream exploded'))).toBe(false);
  expect(isOutOfMoney('nope')).toBe(false);
});

const config = { environmentId: 'env', agents: { printMaster: 'PM', reader: 'R', settings: 'S' } };
const store = { insert: async () => {}, recent: async () => [] };
const form = () => { const f = new FormData(); f.set('file', new File([new Uint8Array(toBinaryStl(cubeTris(20)))], 'c.stl')); return f; };
const collect = async (g: AsyncGenerator<{ event: string; data: string }>) => { const o = []; for await (const e of g) o.push(e); return o; };

beforeEach(() => resetSpendLatch());

test('an out-of-money API error yields an out_of_money error event, and later requests stop without calling Claude', async () => {
  const { client } = multiClient({});
  let creates = 0;
  client.beta.sessions.create = async () => { creates++; throw apiErr(402, 'Payment required'); };
  const first = await collect(handleChat(form(), { client, config, store }));
  const last = first[first.length - 1];
  expect(last.event).toBe('error');
  expect(JSON.parse(last.data).code).toBe('out_of_money');
  const second = await collect(handleChat(form(), { client, config, store }));
  expect(JSON.parse(second[second.length - 1].data).code).toBe('out_of_money');
  expect(creates).toBe(1);
});
