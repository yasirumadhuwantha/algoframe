import type { VisualEntity } from '../types/traceTypes';
import { DiagramHeading, DiagramReference, diagramState } from './DiagramCard';

export function LinkedNodeCard({ node, doubly }: { node: VisualEntity; doubly: boolean }) {
  const pointer = (field: 'previous' | 'next', value: string | null) => <div data-field={field} className="flex flex-col items-center justify-center gap-2 bg-slate-50/60 px-1 py-3 sm:px-2 dark:bg-slate-950/40"><span className="font-mono text-[12px] text-slate-600 dark:text-slate-300">{field === 'previous' ? 'prev' : 'next'}</span><span className="font-mono text-xs font-semibold">{value ?? 'None'}</span></div>;
  const active = node.highlight_state === 'active';
  const verified = node.highlight_state === 'verified';
  return <article className="shrink-0" aria-label={`${doubly ? 'Doubly' : 'Singly'} linked node ${node.val}`}>
    <div data-node-id={node.id} data-state={diagramState(node)} className={`algo-node diagram-card ${active ? 'algo-node-active' : verified ? 'algo-node-verified' : ''}`}>
      <DiagramHeading node={node} />
      <div className={`grid divide-x divide-slate-300 dark:divide-slate-700 ${doubly ? 'grid-cols-[68px_112px_68px] sm:grid-cols-[96px_112px_96px]' : 'grid-cols-[112px_96px]'}`}>
      {doubly && pointer('previous', node.prev_addr)}
      <div data-field="value" className="flex flex-col items-center justify-center gap-1 px-2 py-3"><span className="font-mono text-[12px] text-slate-600 dark:text-slate-300">value</span><strong data-card-value data-long-value={String(node.val).length > 6} className="font-mono text-xl">{node.val}</strong></div>
      {pointer('next', node.next_addr)}
      </div>
      <DiagramReference node={node} />
    </div>
  </article>;
}
