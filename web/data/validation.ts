import type { Lesson } from './curriculum';
import type { SimulationParams } from '../types/traceTypes';
import { hasPositionChoices, resolveOperationPosition, type OperationPosition } from './operations';

export type InputField = 'values' | 'edges' | 'insertValue' | 'insertIndex' | 'capacity' | 'payloadValue' | 'frontIndex' | 'targetVertex';
export type FieldErrors = Partial<Record<InputField, string>>;
const integer = (value: unknown, min: number, max: number) => typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;

export function validateOperation(lesson: Lesson, draft: SimulationParams, text: string, edgeText: string, mode: 'empty' | 'custom', position: OperationPosition) {
  const errors: FieldErrors = {};
  const op = draft.operation ?? 'define';
  const empty = op === 'define' && mode === 'empty';
  const tokens = empty || !text.trim() ? [] : text.split(',').map(value => value.trim());
  if (tokens.some(value => !/^-?\d+$/.test(value))) errors.values = 'Enter comma-separated integers, or leave the values empty.';
  const values = tokens.map(Number);
  if (tokens.length > 24) errors.values = 'Use at most 24 values.';
  else if (!errors.values && values.some(value => !integer(value, -1000000, 1000000))) errors.values = 'Values must be integers between −1,000,000 and 1,000,000.';
  const edges: number[][] = [];
  if (lesson.id === 'graph' && !empty && edgeText.trim()) {
    for (const item of edgeText.split(',')) {
      const match = /^\s*(-?\d+)\s*-\s*(-?\d+)\s*$/.exec(item);
      if (!match) { errors.edges = 'Use pairs such as 0-1, 0-2.'; break; }
      const pair = [Number(match[1]), Number(match[2])];
      if (!pair.every(value => values.includes(value)) || pair[0] === pair[1]) errors.edges = 'Each edge needs two different vertices from the current values.';
      edges.push(pair);
    }
    if (edges.length > 48) errors.edges = 'Use at most 48 edges.';
  }
  const needsValue = ['insert', 'search', 'push', 'enqueue'].includes(op) || (['binary_tree', 'hash_table'].includes(lesson.id) && op === 'delete') || (lesson.id === 'graph' && op !== 'define');
  const params: SimulationParams = { ...lesson.defaults, ...draft, structure: lesson.id, operation: op, values, edges };
  const check = (field: InputField, min: number, max: number, message: string) => { if (!integer(params[field as keyof SimulationParams], min, max)) errors[field] = message; };
  if (needsValue) check('insertValue', -1000000, 1000000, 'Enter an integer between −1,000,000 and 1,000,000.');
  else if (!integer(params.insertValue, -1000000, 1000000)) params.insertValue = lesson.defaults.insertValue;
  check('capacity', 1, 32, 'Capacity must be between 1 and 32.');
  if (hasPositionChoices(lesson.id, op) && !errors.values) {
    const resolved = resolveOperationPosition(params, position);
    params.insertIndex = resolved.insertIndex;
    const max = values.length - (op === 'insert' ? 0 : 1);
    if (max < 0) errors.insertIndex = 'There are no values here. Add a value first.';
    else if (!integer(params.insertIndex, 0, max)) errors.insertIndex = `Use an index from 0 to ${max}.`;
  } else params.insertIndex = 0;
  if (lesson.id === 'queue') check('frontIndex', 0, params.capacity - 1, `Front index must be from 0 to ${Math.max(0, params.capacity - 1)}.`);
  else params.frontIndex = 0;
  if (lesson.id === 'hash_table' && op === 'insert') check('payloadValue', -1000000, 1000000, 'Enter an integer between −1,000,000 and 1,000,000.');
  else params.payloadValue = lesson.defaults.payloadValue;
  if (lesson.id === 'graph' && ['add_edge', 'remove_edge'].includes(op)) {
    if (!values.includes(params.insertValue)) errors.insertValue = 'Choose a vertex from the current values.';
    if (!integer(params.targetVertex, -1000000, 1000000) || !values.includes(params.targetVertex!)) errors.targetVertex = 'Choose a vertex from the current values.';
    else if (params.targetVertex === params.insertValue) errors.targetVertex = 'Choose a different vertex.';
  } else params.targetVertex = lesson.defaults.targetVertex;
  if (lesson.id === 'graph' && ['remove_vertex', 'bfs', 'dfs'].includes(op) && !values.includes(params.insertValue)) errors.insertValue = 'Choose a vertex from the current values.';
  if (!lesson.operations.includes(op)) errors.values = 'Choose a supported operation.';
  return { params: Object.keys(errors).length ? null : params, errors };
}
