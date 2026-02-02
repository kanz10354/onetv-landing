import { scrypt } from 'https://esm.sh/scrypt-js@3.0.1';
import { base64UrlEncode, timingSafeEqualStr } from './crypto.ts';

export function normalizeEmail(email: unknown) {
  const s = String(email || '').trim().toLowerCase();
  if (!s) return '';
  return s;
}

export function makeSalt() {
  const saltBytes = new Uint8Array(16);
  crypto.getRandomValues(saltBytes);
  return base64UrlEncode(saltBytes);
}

export async function hashPassword(password: unknown, salt: unknown) {
  const pass = String(password || '');
  const s = String(salt || '');
  const passBytes = new TextEncoder().encode(pass);
  const saltBytes = new TextEncoder().encode(s);
  const key = await scrypt(passBytes, saltBytes, 16384, 8, 1, 32);
  return base64UrlEncode(key);
}

export async function verifyPassword(password: unknown, salt: unknown, hash: unknown) {
  const h = await hashPassword(password, salt);
  return timingSafeEqualStr(h, String(hash || ''));
}

export function validatePassword(pw: unknown) {
  const s = String(pw || '');
  if (s.length < 10) return { ok: false, error: 'password_too_short' };
  return { ok: true };
}
