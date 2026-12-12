import { readPreference } from './preferences';

export type DiagnosticName = 'LCP' | 'INP' | 'CLS' | 'simulation_ms' | 'simulation_failed' | 'client_error';
type Event = { name: DiagnosticName; value: number };
let enabled = false;
let installed = false;
let sessionAllowed = true;
let vitalsInstalled = false;
let queue: Event[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
const allowed = () => enabled && sessionAllowed && navigator.doNotTrack !== '1' && readPreference('diagnostics') !== 'off';
export function reportDiagnostic(name: DiagnosticName, value: number) {
  if (!allowed() || !Number.isFinite(value) || value < 0 || value > 600000) return;
  queue = [...queue.slice(-9), { name, value: Math.round(value * 1000) / 1000 }];
  if (name === 'simulation_failed' || name === 'client_error') flushDiagnostics();
  else if (!flushTimer) flushTimer = setTimeout(flushDiagnostics, 1500);
}
export function flushDiagnostics() {
  if (flushTimer) { clearTimeout(flushTimer); flushTimer = null; }
  if (!allowed()) { queue = []; return; }
  if (!queue.length) return;
  const body = JSON.stringify({ events: queue }); queue = [];
  try {
    void fetch('/api/telemetry', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer' }).catch(() => {});
  } catch { /* Diagnostics never block the learning tool. */ }
}
export async function startDiagnostics(production: boolean) {
  enabled = production;
  if (!production || installed) return;
  installed = true;
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushDiagnostics(); });
  window.addEventListener('pagehide', flushDiagnostics);
  window.addEventListener('algoframe:diagnostics', event => {
    sessionAllowed = (event as CustomEvent<{ enabled: boolean }>).detail?.enabled !== false;
    if (!allowed()) queue = []; else void installVitals();
  });
  window.addEventListener('error', () => reportDiagnostic('client_error', 1));
  window.addEventListener('unhandledrejection', () => reportDiagnostic('client_error', 1));
  await installVitals();
}
async function installVitals() {
  if (!allowed() || vitalsInstalled) return;
  vitalsInstalled = true;
  try {
    const { onCLS, onINP, onLCP } = await import('web-vitals');
    const send = ({ name, value }: { name: string; value: number }) => { reportDiagnostic(name as DiagnosticName, value); if (document.visibilityState === 'hidden') flushDiagnostics(); };
    onCLS(send); onINP(send); onLCP(send);
  } catch { /* Unsupported metrics stay unavailable rather than being invented. */ }
}
