import { OPERATION_LABELS, type Lesson } from './curriculum';
import type { SimulationParams, StructureType } from '../types/traceTypes';

export type OperationPosition = 'start' | 'end' | 'index';

export function hasPositionChoices(structure: StructureType, operation: string) {
  return (['dynamic_array', 'singly_linked_list', 'doubly_linked_list'].includes(structure) && ['insert', 'delete'].includes(operation)) ||
    (structure === 'dynamic_array' && operation === 'access');
}

export function operationLabel(structure: StructureType, operation: string, position: OperationPosition = 'index'): string {
  if (hasPositionChoices(structure, operation)) {
    if (operation === 'access') return position === 'start' ? 'Access First Element' : position === 'end' ? 'Access Last Element' : 'Access by Index';
    return `${operation === 'insert' ? 'Insert' : 'Delete'} at ${position === 'start' ? 'Start' : position === 'end' ? 'End' : 'Index'}`;
  }
  const contextual: Partial<Record<StructureType, Record<string, string>>> = {
    stack: { push: 'Push to Top', pop: 'Pop from Top', peek: 'Peek at Top' },
    queue: { enqueue: 'Enqueue at Rear', dequeue: 'Dequeue from Front', peek: 'Peek at Front' },
    binary_tree: { insert: 'Insert Key', delete: 'Delete Key', search: 'Search by Key' },
    hash_table: { insert: 'Insert or Update Key', delete: 'Delete by Key', search: 'Search by Key' },
  };
  return contextual[structure]?.[operation] ?? (operation === 'search' ? 'Search by Value' : OPERATION_LABELS[operation] ?? operation);
}

export function operationChoices(lesson: Lesson, isDefined: boolean) {
  return lesson.operations.map(operation => ({
    value: operation,
    label: operation === 'define' ? 'Set Up' : hasPositionChoices(lesson.id, operation)
      ? operation === 'access' ? 'Access' : OPERATION_LABELS[operation]
      : operationLabel(lesson.id, operation),
    disabled: !isDefined && operation !== 'define',
  }));
}

export function positionChoices(operation: string): { value: OperationPosition; label: string }[] {
  return [
    { value: 'start', label: operation === 'access' ? 'First Element' : 'At Start' },
    { value: 'end', label: operation === 'access' ? 'Last Element' : 'At End' },
    { value: 'index', label: operation === 'access' ? 'By Index' : 'At Index' },
  ];
}

/** Resolve from validated, submitted values; endpoint shortcuts never cache an index. */
export function resolveOperationPosition(params: SimulationParams, position: OperationPosition): SimulationParams {
  if (!hasPositionChoices(params.structure, params.operation ?? '') || position === 'index') return params;
  return { ...params, insertIndex: position === 'start' ? 0 : params.values.length - (params.operation === 'insert' ? 0 : 1) };
}
