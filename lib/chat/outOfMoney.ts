/** True when an API error means the account ran out of money (spend cap, credits or billing), not an ordinary failure. */
export function isOutOfMoney(e: unknown): boolean {
  if (!e || typeof e !== 'object') return false;
  const status = (e as { status?: unknown }).status;
  const message = String((e as { message?: unknown }).message ?? '');
  if (status === 402) return true;
  if (status === 429 || status === 400 || status === 403)
    return /credit|usage limit|spend limit|spending limit|budget|billing|insufficient funds|out of money/i.test(message);
  return false;
}
