import type { SimulationParams, SimulationTrace } from '../types/traceTypes';

export class SimulationError extends Error {
  constructor(message: string, public code: 'network' | 'timeout' | 'response' | 'validation' | 'limited', public retryable = true, public retryAfter = 0) { super(message); }
}
interface Options { signal?: AbortSignal; timeoutMs?: number; fetcher?: typeof fetch }
export async function requestSimulation(params: SimulationParams, { signal, timeoutMs = 15000, fetcher = fetch }: Options = {}): Promise<SimulationTrace> {
  const controller = new AbortController(); let timedOut = false;
  const cancel = () => controller.abort();
  signal?.addEventListener('abort', cancel, { once: true });
  if (signal?.aborted) controller.abort();
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs);
  try {
    if (controller.signal.aborted) throw new DOMException('Aborted', 'AbortError');
    const response = await fetcher('/api/simulate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(params), signal: controller.signal });
    const delay = Number(response.headers.get('Retry-After'));
    const retryAfter = Number.isFinite(delay) ? Math.max(0, Math.min(120, Math.ceil(delay))) : 0;
    if (response.status === 429) {
      throw new SimulationError('A few too many operations. Please wait, then try again.', 'limited', true, retryAfter || 30);
    }
    let data: SimulationTrace & { error?: string };
    try { data = await response.json(); }
    catch { throw new SimulationError('The server returned an unexpected response. Please try again.', 'response', true, retryAfter); }
    if (!response.ok) {
      const safe = typeof data?.error === 'string' && data.error.length < 200 && !/[<>]/.test(data.error);
      if (response.status >= 400 && response.status < 500 && safe) throw new SimulationError(data.error!, 'validation', false);
      throw new SimulationError('The simulation is temporarily unavailable. Please try again.', 'response', true, retryAfter);
    }
    if (!data?.analysis || data.metadata?.operation !== params.operation || !Array.isArray(data.metadata?.final_values) || !Array.isArray(data.steps) || !data.steps.length || typeof data.python_code !== 'string') {
      throw new SimulationError('The server returned an incomplete response. Please try again.', 'response');
    }
    return data;
  } catch (error) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    if (timedOut) throw new SimulationError('This is taking longer than expected. Please try again.', 'timeout');
    if (error instanceof SimulationError) throw error;
    throw new SimulationError(typeof navigator !== 'undefined' && !navigator.onLine ? 'You appear to be offline. Reconnect, then try again.' : 'Unable to connect. Check your connection and try again.', 'network');
  } finally { clearTimeout(timer); signal?.removeEventListener('abort', cancel); }
}
