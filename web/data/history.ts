export interface History<T> { entries: T[]; index: number }
export function pushHistory<T>(history: History<T>, entry: T): History<T> {
  const entries = [...history.entries.slice(0, history.index + 1), entry].slice(-20);
  return { entries, index: entries.length - 1 };
}
export function moveHistory<T>(history: History<T>, direction: -1 | 1): History<T> {
  if (!history.entries.length) return history;
  return { ...history, index: Math.max(0, Math.min(history.entries.length - 1, history.index + direction)) };
}
export function limitHistory<T>(history: History<T>, weight: (entry: T) => number, budget: number): History<T> {
  const next = { entries: [...history.entries], index: history.index };
  while (next.entries.length > 1 && next.entries.reduce((count, entry) => count + weight(entry), 0) > budget) {
    if (next.index > 0) { next.entries.shift(); next.index--; }
    else next.entries.pop();
  }
  return next;
}
