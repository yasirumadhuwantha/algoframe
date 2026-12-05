import { LESSONS } from './curriculum';
import { validateOperation } from './validation';
import { hasPositionChoices, type OperationPosition } from './operations';
import type { SimulationParams } from '../types/traceTypes';

export interface SharedExample { replay: SimulationParams; draft: SimulationParams; position: OperationPosition; replayPosition: OperationPosition }
const positionOK = (value: unknown): value is OperationPosition => typeof value === 'string' && ['start', 'end', 'index'].includes(value);
function checkedParams(input: unknown, position: OperationPosition): SimulationParams | null {
  if (!input || typeof input !== 'object') return null;
  const raw = input as SimulationParams;
  const lesson = LESSONS.find(item => item.id === raw.structure);
  if (!lesson || !Array.isArray(raw.values) || raw.values.some(value => typeof value !== 'number') || !Array.isArray(raw.edges ?? []) || (raw.edges ?? []).some(pair => !Array.isArray(pair) || pair.length !== 2 || pair.some(value => typeof value !== 'number'))) return null;
  if (position !== 'index' && !hasPositionChoices(lesson.id, raw.operation ?? '')) return null;
  const canonical: SimulationParams = { structure: lesson.id, operation: raw.operation, values: raw.values,
    insertValue: raw.insertValue, insertIndex: raw.insertIndex, capacity: raw.capacity,
    payloadValue: raw.payloadValue ?? lesson.defaults.payloadValue, frontIndex: raw.frontIndex ?? lesson.defaults.frontIndex,
    targetVertex: raw.targetVertex ?? lesson.defaults.targetVertex, edges: raw.edges ?? [] };
  const result = validateOperation(lesson, canonical, raw.values.join(','), (raw.edges ?? []).map(pair => pair.join('-')).join(','), 'custom', position);
  return result.params;
}
export function readSharedExample(search: string): { example: SharedExample | null; invalid: boolean } {
  const raw = new URLSearchParams(search).get('example');
  if (raw === null) return { example: null, invalid: false };
  try {
    if (raw.length > 16000) throw new Error('Too large');
    const data = JSON.parse(raw);
    if (data?.v !== 1 || !positionOK(data.position) || !positionOK(data.replayPosition)) throw new Error('Unsupported example');
    const replay = checkedParams(data.replay, data.replayPosition), draft = checkedParams(data.draft, data.position);
    if (!replay || !draft || replay.structure !== draft.structure) throw new Error('Invalid data');
    return { example: { replay, draft, position: data.position, replayPosition: data.replayPosition }, invalid: false };
  } catch { return { example: null, invalid: true }; }
}
export function makeShareURL(base: string, example: SharedExample) {
  const encoded = JSON.stringify({ v: 1, ...example });
  const check = readSharedExample(`?example=${encodeURIComponent(encoded)}`);
  if (!check.example) throw new Error('This example cannot be shared. Check its values and operation.');
  const url = new URL(base);
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Use a web URL for this example.');
  url.username = ''; url.password = '';
  url.search = ''; url.hash = 'workspace'; url.searchParams.set('example', JSON.stringify({ v: 1, ...check.example }));
  if (url.href.length > 16000) throw new Error('This example link is too long. Try a smaller example.');
  return url.href;
}
