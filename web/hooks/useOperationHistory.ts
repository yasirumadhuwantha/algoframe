import { useCallback, useRef, useState } from 'react';
import { limitHistory, moveHistory, pushHistory, type History } from '../data/history';
import type { OperationPosition } from '../data/operations';
import type { SimulationParams, SimulationTrace } from '../types/traceTypes';

export interface WorkspaceSnapshot {
  trace: SimulationTrace; state: SimulationParams; replay: SimulationParams;
  label: string; defined: boolean; replayPosition: OperationPosition;
}
const signature = (entry: WorkspaceSnapshot) => JSON.stringify([entry.defined, entry.state.values, entry.state.edges, entry.state.capacity, entry.state.frontIndex, entry.trace.metadata.table]);
export function useOperationHistory() {
  const [history, setHistory] = useState<History<WorkspaceSnapshot>>({ entries: [], index: -1 });
  const current = useRef(history);
  const commit = useCallback((next: History<WorkspaceSnapshot>) => { current.current = next; setHistory(next); }, []);
  const clear = useCallback(() => commit({ entries: [], index: -1 }), [commit]);
  const record = useCallback((entry: WorkspaceSnapshot, mutation: boolean) => {
    const previous = current.current, old = previous.entries[previous.index];
    let next: History<WorkspaceSnapshot>;
    if (!old || (mutation && signature(old) !== signature(entry))) {
      next = pushHistory(previous, entry);
    } else {
      const entries = [...previous.entries]; entries[previous.index] = entry; next = { ...previous, entries };
    }
    commit(limitHistory(next, entry => entry.trace.steps.length, 4000));
  }, [commit]);
  const move = useCallback((direction: -1 | 1) => {
    const next = moveHistory(current.current, direction);
    if (next.index === current.current.index) return null;
    commit(next); return next.entries[next.index];
  }, [commit]);
  return { record, clear, move, current, canUndo: history.index > 0, canRedo: history.index >= 0 && history.index < history.entries.length - 1 };
}
