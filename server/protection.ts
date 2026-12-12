import { createHmac } from 'node:crypto';
import type { RequestHandler } from 'express';

export class WindowLimiter {
  private entries = new Map<string, { count: number; end: number }>();
  constructor(private maxKeys = 4096) {}
  take(key: string, limit: number, now = Date.now()) {
    for (const [old, value] of this.entries) if (value.end <= now) this.entries.delete(old);
    const old = this.entries.get(key);
    if (!old && this.entries.size >= this.maxKeys) return 60;
    const entry = old ?? { count: 0, end: now + 60000 };
    if (entry.count >= limit) return Math.max(1, Math.ceil((entry.end - now) / 1000));
    entry.count++; this.entries.set(key, entry); return 0;
  }
}
export function validateEvents(payload: unknown): { name: string; value: number }[] {
  const input = payload as { events?: { name: string; value: number }[] };
  const names = ['LCP', 'INP', 'CLS', 'simulation_ms', 'simulation_failed', 'client_error'];
  if (!input || Object.keys(input).join(',') !== 'events' || !Array.isArray(input.events) || !input.events.length || input.events.length > 10 || input.events.some(event => !event || Object.keys(event).sort().join(',') !== 'name,value' || !names.includes(event.name) || typeof event.value !== 'number' || !Number.isFinite(event.value) || event.value < 0 || event.value > 600000)) throw new Error('Use a valid diagnostic batch');
  return input.events;
}
export const record = (event: string, fields: Record<string, string | number> = {}) => console.log(JSON.stringify({ event, ...fields }));
const limiter = new WindowLimiter();
let running = 0;
export class BusyError extends Error { constructor() { super('The simulator is busy. Please try again.'); } }
export async function withSimulationSlot<T>(work: () => Promise<T>): Promise<T> {
  if (running >= 4) throw new BusyError();
  running++;
  try { return await work(); } finally { running--; }
}
async function take(key: string, scope: string, limit: number) {
  const { UPSTASH_REDIS_REST_URL: url, UPSTASH_REDIS_REST_TOKEN: token, RATE_LIMIT_SECRET: secret } = process.env;
  if (!url && !token) return limiter.take(`${scope}:${key}`, limit);
  if (!url || !token || !secret || secret.length < 32 || new URL(url).protocol !== 'https:') throw new Error('Limit unavailable');
  const digest = createHmac('sha256', secret).update(key).digest('hex');
  const script = "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],60) end; return {n,redis.call('TTL',KEYS[1])}";
  const response = await fetch(url, { method: 'POST', redirect: 'error', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(['EVAL', script, '1', `algoframe:${scope}:${digest}`, String(limit)]), signal: AbortSignal.timeout(1500) });
  if (!response.ok) throw new Error('Limit unavailable');
  const data = await response.json(); const [count, ttl] = data.result ?? [];
  if (!Number.isInteger(count) || !Number.isInteger(ttl) || ttl < 0) throw new Error('Limit unavailable');
  return count > limit ? Math.max(1, Math.min(60, ttl)) : 0;
}
export const apiProtection: RequestHandler = async (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Content-Type-Options', 'nosniff');
  const scope = req.path === '/simulate' ? 'simulate' : req.path === '/telemetry' ? 'telemetry' : null;
  if (!scope) return next();
  if (scope === 'simulate') { const started = performance.now(); res.on('finish', () => record('simulation', { status: res.statusCode, duration_ms: Math.round(performance.now() - started) })); }
  if (req.headers.origin) {
    try { if (new URL(req.headers.origin).host !== req.headers.host || !['https:', 'http:'].includes(new URL(req.headers.origin).protocol)) return void res.status(403).json({ error: 'Origin is not allowed' }); }
    catch { return void res.status(403).json({ error: 'Origin is not allowed' }); }
  }
  try {
    // Express does not trust forwarded headers; deploy behind a correctly configured proxy.
    const retry = await take(req.ip ?? req.socket.remoteAddress ?? 'unknown', scope, scope === 'simulate' ? 120 : 30);
    if (retry) { res.setHeader('Retry-After', retry); return void res.status(429).json({ error: 'Too many requests. Please wait and try again.' }); }
  } catch { record('rate_limit_unavailable'); res.setHeader('Retry-After', '5'); return void res.status(503).json({ error: 'Service is temporarily unavailable. Please try again.' }); }
  next();
};
