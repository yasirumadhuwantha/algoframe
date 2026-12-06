import { useEffect, useId, useRef } from 'react';
import { Eye, ListStart, Play, RotateCcw } from 'lucide-react';
import { Dropdown } from './Dropdown';
import type { Lesson } from '../data/curriculum';
import { hasPositionChoices, operationChoices, positionChoices, type OperationPosition } from '../data/operations';
import type { SimulationParams } from '../types/traceTypes';
import type { FieldErrors, InputField } from '../data/validation';

interface Props {
  lesson: Lesson; draft: SimulationParams; onDraft: (next: SimulationParams) => void;
  onOperation: (operation: string) => void; values: string; onValues: (values: string) => void;
  edges: string; onEdges: (edges: string) => void; definitionMode: 'empty' | 'custom';
  onDefinitionMode: (mode: 'empty' | 'custom') => void; isDefined: boolean;
  onResetDefinition: () => void; loading: boolean; onRun: () => void;
  position: OperationPosition;
  onPosition: (position: OperationPosition) => void;
  errors: FieldErrors; onPreview: () => void;
}

export function OperationForm({ lesson, draft, onDraft, onOperation, values, onValues, edges, onEdges,
  definitionMode, onDefinitionMode, isDefined, onResetDefinition, loading, onRun, position, onPosition, errors, onPreview }: Props) {
  const id = useId();
  const custom = useRef<HTMLDetailsElement>(null);
  useEffect(() => { if (['values', 'edges', 'capacity', 'frontIndex'].some(key => errors[key as InputField]) && custom.current) custom.current.open = true; }, [errors]);
  const error = (field: InputField) => errors[field] && <span id={`${id}-${field}`} className="field-error" role="alert">{errors[field]}</span>;
  const attributes = (field: InputField) => ({ 'aria-invalid': errors[field] ? true : undefined, 'aria-describedby': errors[field] ? `${id}-${field}` : undefined });
  const defining = draft.operation === 'define';
  const graph = lesson.id === 'graph';
  const positional = hasPositionChoices(lesson.id, draft.operation ?? 'define');
  const indexed = positional && position === 'index';
  const count = values.trim() ? values.split(',').length : 0;
  const indexMax = Math.max(0, count - (draft.operation === 'insert' ? 0 : 1));
  const needsValue = ['insert', 'search', 'push', 'enqueue'].includes(draft.operation!) || (['binary_tree', 'hash_table'].includes(lesson.id) && draft.operation === 'delete');
  const numeric = (name: string, key: 'insertValue' | 'insertIndex' | 'capacity' | 'payloadValue' | 'frontIndex' | 'targetVertex', min = -1000000, max = 1000000) => (
    <label className="grid min-w-0 gap-1 text-xs text-slate-600 dark:text-slate-300">
      {name}<input className="play-input w-28" aria-label={name} type="number" step="1" min={min} max={max} required {...attributes(key)}
        value={Number.isFinite(draft[key]) ? draft[key] : ''}
        onChange={e => onDraft({ ...draft, [key]: e.target.value === '' ? NaN : Number(e.target.value) })} />{error(key)}
      {key === 'insertIndex' && !errors.insertIndex && <span className="field-range">{count || draft.operation === 'insert' ? `Index Range: 0–${indexMax}` : 'Empty Structure'}</span>}
    </label>
  );
  return <form aria-label="Operation controls" noValidate onSubmit={e => { e.preventDefault(); onRun(); }} className="space-y-4">
    <fieldset disabled={loading} className="min-w-0 space-y-4 disabled:opacity-60">
      <legend className="sr-only">Choose and run an operation</legend>
      {defining ? <div className="space-y-3">
        <fieldset className="flex flex-wrap gap-4 text-sm"><legend className="sr-only">Starting Values</legend>
          {(['empty', 'custom'] as const).map(mode => <label key={mode} className="flex items-center gap-2">
            <input type="radio" name="definition" value={mode} checked={definitionMode === mode} onChange={() => onDefinitionMode(mode)} />
            {mode === 'empty' ? 'Start Empty' : 'Use My Own Values'}
          </label>)}
        </fieldset>
        {definitionMode === 'custom' && <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-xs">{graph ? 'Vertices' : 'Initial Values'}<input aria-label={graph ? 'Vertices' : 'Initial Values'} {...attributes('values')} className="play-input" value={values} onChange={e => onValues(e.target.value)} placeholder="10, 20, 30" />{error('values')}</label>
          {graph && <label className="grid gap-1 text-xs">Initial Edges<input aria-label="Initial Edges" {...attributes('edges')} className="play-input" value={edges} onChange={e => onEdges(e.target.value)} placeholder="0-1, 0-2" />{error('edges')}</label>}
        </div>}
      </div> : null}
      <div className="flex flex-wrap items-start gap-3">
        <label className="grid min-w-0 gap-1 text-sm font-medium text-slate-700 dark:text-slate-200">Operation
          <Dropdown label="Operation" icon={<Play size={18} />} className="w-full sm:w-64" value={draft.operation ?? 'define'} onChange={onOperation}
            options={operationChoices(lesson, isDefined)} />
        </label>
        {positional && <label className="grid min-w-0 gap-1 text-sm font-medium text-slate-700 dark:text-slate-200">Position
          <Dropdown label="Position" icon={<ListStart size={18} />} className="w-full sm:w-48" value={position}
            invalid={!indexed && !!errors.insertIndex} describedBy={!indexed && errors.insertIndex ? `${id}-insertIndex` : undefined}
            onChange={value => onPosition(value as OperationPosition)} options={positionChoices(draft.operation!)} />{!indexed && error('insertIndex')}
        </label>}
        {needsValue && numeric(lesson.id === 'hash_table' || lesson.id === 'binary_tree' ? 'Key' : 'Value', 'insertValue')}
        {graph && !defining && numeric(['bfs', 'dfs'].includes(draft.operation!) ? 'Start Vertex' : ['add_edge', 'remove_edge'].includes(draft.operation!) ? 'From Vertex' : 'Vertex', 'insertValue')}
        {graph && ['add_edge', 'remove_edge'].includes(draft.operation!) && numeric('To Vertex', 'targetVertex')}
        {indexed && numeric('Position (Index)', 'insertIndex', 0, indexMax)}
        {lesson.id === 'hash_table' && draft.operation === 'insert' && numeric('Associated Value', 'payloadValue')}
      </div>
      <details ref={custom} className="play-details">
        <summary>Custom Inputs &amp; Capacity</summary>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          {!defining && <label className="grid min-w-0 flex-1 gap-1 text-xs">{graph ? 'Current Vertices' : 'Current Values'}<input aria-label={graph ? 'Current Vertices' : 'Current Values'} {...attributes('values')} className="play-input w-full" value={values} onChange={e => onValues(e.target.value)} placeholder="10, 20, 30" />{error('values')}</label>}
          {graph && !defining && <label className="grid min-w-0 flex-1 gap-1 text-xs">Current Edges<input aria-label="Current Edges" {...attributes('edges')} className="play-input w-full" value={edges} onChange={e => onEdges(e.target.value)} placeholder="0-1, 0-2" />{error('edges')}</label>}
          {['dynamic_array', 'stack', 'queue', 'hash_table'].includes(lesson.id) && numeric(lesson.id === 'hash_table' ? 'Buckets' : 'Capacity', 'capacity', 1, 32)}
          {lesson.id === 'queue' && numeric('Front Index', 'frontIndex', 0, 31)}
        </div>
      </details>
      <div className="flex flex-wrap items-center gap-2.5 border-t border-slate-200 pt-3 dark:border-slate-800">
        <button type="submit" disabled={loading} className="algo-primary inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold">
          <Play size={16} aria-hidden="true" />{loading ? 'Preparing…' : defining ? 'Create Structure' : 'Run'}
        </button>
        {isDefined && !defining && <button type="button" onClick={onPreview} className="play-chip" aria-label="Preview operation"><Eye size={18} aria-hidden="true" />Preview</button>}
        {isDefined && <button type="button" onClick={onResetDefinition} className="play-chip" aria-label="Reset structure"><RotateCcw size={14} />Reset</button>}
      </div>
    </fieldset>
  </form>;
}
