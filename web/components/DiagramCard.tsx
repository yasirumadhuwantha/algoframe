import type { VisualEntity } from '../types/traceTypes';

export function diagramState(node: VisualEntity) {
  return node.highlight_state === 'active' ? 'active' : node.highlight_state === 'verified' ? 'verified' : node.val === null ? 'empty' : 'occupied';
}

export function DiagramHeading({ node, compact = false }: { node: VisualEntity; compact?: boolean }) {
  const state = diagramState(node);
  const status = state === 'active' ? 'Current' : state === 'verified' ? node.status_tag : state === 'empty' ? 'Free' : 'Set';
  return <span data-card-heading className={`diagram-card-heading ${compact ? 'diagram-card-heading-compact' : ''}`}>
    <span>{node.lane === 'staging' ? 'New · Unlinked' : node.role_label.includes('TOP') ? node.role_label : node.role_label.split(' · ')[0]}</span>
    <span data-card-status className={compact ? 'sr-only' : 'diagram-card-status'}>{status}</span>
  </span>;
}

export function DiagramReference({ node, vertex = false }: { node: VisualEntity; vertex?: boolean }) {
  return <span data-card-reference className="diagram-card-reference" aria-label={`${vertex ? 'Vertex ID' : 'Illustrative Address'}: ${node.addr}`} title={`${vertex ? 'Vertex ID' : 'Illustrative Address'}: ${node.addr}`}>
    <span>{node.addr}</span>
  </span>;
}
