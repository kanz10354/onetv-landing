declare const Deno: { env: { get: (name: string) => string | undefined } };

export function getEnv(name: string, fallback = ''): string {
  const v = Deno.env.get(name);
  return v === undefined ? fallback : v;
}

export function getFirstEnv(names: string[]): string {
  for (const n of names) {
    const v = Deno.env.get(n);
    if (v !== undefined && String(v).trim()) return String(v).trim();
  }
  return '';
}
