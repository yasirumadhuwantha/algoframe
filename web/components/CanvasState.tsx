import { Activity, Check, Minus, ChevronDown, ChevronUp } from 'lucide-react';
import { useId, useState } from 'react';
import { readPreference, writePreference } from '../data/preferences';
import type { SimulationStep, StructureType } from '../types/traceTypes';

/** Read-only state floats above the canvas without reducing its drawing area. */
const formatLabel = (name: string) =>
  name.length <= 1 ? name : name.replace(/_/g, ' ').replace(/\b[a-z]/g, char => char.toUpperCase());

export function CanvasState({ step, structure }: { step: SimulationStep; structure: StructureType }) {
  const [collapsed, setCollapsed] = useState(() => readPreference('stateCollapsed') === 'true');
  const contentId = useId();
  const variables = Object.entries(step.variables ?? {});
  if (!variables.length) return null;
  const size = step.variables?.size;
  const buffer = ['dynamic_array', 'stack', 'queue'].includes(structure);
  const capacity = typeof step.variables?.capacity === 'number' ? step.variables.capacity : buffer ? step.nodes.length : undefined;
  const hasCapacity = typeof size === 'number' && typeof capacity === 'number' && capacity > 0;
  const percent = hasCapacity ? Math.max(0, Math.min(100, size / capacity * 100)) : 0;
  const arrays: [string, (string | number | null)[]][] = variables.filter((entry): entry is [string, number[]] => Array.isArray(entry[1]) && !(buffer && entry[0] === 'data'));
  if (buffer && variables.some(([name]) => name === 'data')) arrays.push(['data', step.nodes.map(node => node.val)]);
  const scalars = variables.filter(([name, value]) => !Array.isArray(value) && !(buffer && name === 'data') && !(hasCapacity && (name === 'size' || name === 'capacity')));
  return <div className="canvas-state-dock" data-collapsed={collapsed}>
    <figure aria-label="Live variables" className="canvas-state">
      <figcaption className="canvas-state-header"><span className="canvas-state-title"><Activity size={18} aria-hidden="true" />Live State</span>
      {hasCapacity && <div className="canvas-capacity" role="meter" aria-label="Capacity usage" aria-valuemin={0} aria-valuemax={capacity} aria-valuenow={size}>
        <svg viewBox="0 0 44 44" aria-hidden="true"><circle className="capacity-track" cx="22" cy="22" r="17" /><circle className="capacity-fill" cx="22" cy="22" r="17" pathLength="100" strokeDasharray={`${percent} 100`} /></svg>
        <div><strong>{size} <span>/ {capacity}</span></strong><span className="canvas-state-label">Capacity</span></div>
      </div>}
      <button type="button" className="play-icon state-collapse" aria-label={collapsed ? 'Expand live state' : 'Collapse live state'} aria-expanded={!collapsed} aria-controls={collapsed ? undefined : contentId} title={collapsed ? 'Expand Live State' : 'Collapse Live State'} onClick={() => { const next = !collapsed; setCollapsed(next); writePreference('stateCollapsed', String(next)); }}>{collapsed ? <ChevronUp size={20} aria-hidden="true" /> : <ChevronDown size={20} aria-hidden="true" />}</button>
      </figcaption>
      {!collapsed && <div id={contentId} className="canvas-state-content">
        {arrays.map(([name, values]) => <div key={name} className="canvas-state-array">
          <span className="canvas-state-label">{formatLabel(name)}</span>
          <ol aria-label={formatLabel(name)} className="canvas-state-cells">
            {values.map((value, index) => <li key={index} data-variable-cell={name} aria-label={`Index ${index}: ${value ?? 'Empty'}`} title={`Index ${index}`} className={step.variables?.i === index ? 'is-current' : undefined}>{value ?? '∅'}</li>)}
            {!values.length && <li aria-label="Empty sequence" className="is-empty">∅</li>}
          </ol>
        </div>)}
        {!!scalars.length && <dl className="canvas-state-values">{scalars.map(([name, value]) => <div key={name}>
          <dt className="canvas-state-label">{formatLabel(name)}</dt>
          <dd title={String(value ?? 'None')}>{typeof value === 'boolean' ? <><span className="sr-only">{String(value)}</span>{value ? <Check size={18} aria-hidden="true" /> : <Minus size={18} aria-hidden="true" />}</> : value === null ? '∅' : String(value)}</dd>
        </div>)}</dl>}
      </div>}
      <span className="sr-only">Current instruction: {step.action_text}</span>
    </figure>
  </div>;
}
