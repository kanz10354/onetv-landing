import { sha256Hex } from './crypto.ts';

export async function sha256HexFrom(input: unknown): Promise<string> {
  const s = typeof input === 'string' ? input : JSON.stringify(input ?? null);
  return await sha256Hex(s);
}
