import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Activity, ArrowRight, Check, CircleDot, Plus, X } from 'lucide-react';
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react';
import type { SimulationParams, SimulationStep, SimulationTrace, VisualEntity } from '../types/traceTypes';
import { LinkedNodeCard } from './LinkedNodeCard';
import { CanvasState } from './CanvasState';
import { CanvasViewport } from './CanvasViewport';
import { previewTargets } from '../data/preview';
import { DiagramHeading, DiagramReference, diagramState } from './DiagramCard';
import { operationLabel as getOperationLabel } from '../data/operations';

const SPRING = { type: 'spring' as const, stiffness: 150, damping: 24 };
interface Props {
  trace: SimulationTrace; step: SimulationStep; editable: boolean;
  onInsert: (index: number) => void; onEdit: (index: number, value: number) => void;
  onAction: (operation: string, patch?: Partial<SimulationParams>) => void;
  toolbar?: ReactNode;
  playback?: ReactNode;
  operationDisplayLabel?: string;
  preview?: { params: SimulationParams; label: string } | null;
  onCancelPreview?: () => void; onRunPreview?: () => void;
}
export function LearningCanvas({ trace, step, editable, onInsert, onEdit, onAction, toolbar, playback, operationDisplayLabel, preview, onCancelPreview, onRunPreview }: Props) {
  const [selected, setSelected] = useState<string[]>([]);
  const [editValue, setEditValue] = useState('');
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [transfer, setTransfer] = useState<{ fromX: number; toX: number; y: number; width: number; height: number; value: number | string | null } | null>(null);
  const reduced = useReducedMotion();
  const [compactNodes, setCompactNodes] = useState(() => window.matchMedia('(max-width:639px)').matches);
  useEffect(() => {
    const media = window.matchMedia('(max-width:639px)');
    const resize = () => setCompactNodes(media.matches);
    media.addEventListener('change', resize);
    return () => media.removeEventListener('change', resize);
  }, []);
  const markerId = useId().replace(/:/g, '');
  const kind = trace.structure;
  const targets = preview ? previewTargets(preview.params, step) : null;
  const operationLabel = operationDisplayLabel ?? getOperationLabel(kind, String(trace.metadata.operation));
  const title = operationLabel ? `${trace.title.split(' · ')[0]} · ${operationLabel}` : trace.title;
  const StatusIcon = step.execution_status === 'COMPLETED' ? Check : step.execution_status === 'READY' ? CircleDot : Activity;
  const selectedNode = step.nodes.find(n => n.id === selected.at(-1));
  const graph = kind === 'graph';
  const hasGraphTraversal = graph && (['order', 'queue'].some(key => Array.isArray(step.variables?.[key])) || typeof step.variables?.stack === 'string');
  const linked = kind.includes('linked_list');
  const linkedWidth = kind === 'doubly_linked_list' ? compactNodes ? 248 : 304 : 208;
  const linkedPitch = linkedWidth + (kind === 'doubly_linked_list' ? 66 : 67);
  useEffect(() => { setSelected([]); }, [trace]);
  useEffect(() => {
    if (!preview) return;
    const frame = requestAnimationFrame(() => stageRef.current?.querySelector<HTMLElement>('[data-preview]')?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: reduced ? 'instant' : 'smooth' }));
    return () => cancelAnimationFrame(frame);
  }, [preview, reduced]);
  useLayoutEffect(() => {
    setTransfer(null);
    if (kind !== 'dynamic_array' || reduced || !stageRef.current) return;
    const line = trace.python_code.split('\n')[step.python_line - 1];
    const index = step.variables?.i;
    if (typeof index !== 'number') return;
    const source = line.includes('data[i] = data[i - 1]') ? index - 1 : line.includes('data[i] = data[i + 1]') ? index + 1 : null;
    if (source === null) return;
    const stage = stageRef.current;
    const from = stage.querySelector<HTMLElement>(`[data-slot="${source}"]`);
    const to = stage.querySelector<HTMLElement>(`[data-slot="${index}"]`);
    if (!from || !to) return;
    const content = stage.querySelector<HTMLElement>('[data-diagram-content]')!;
    const origin = content.getBoundingClientRect(), a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
    const scale = origin.width / content.offsetWidth || 1;
    setTransfer({ fromX: (a.left - origin.left) / scale, toX: (b.left - origin.left) / scale, y: (b.top - origin.top) / scale, width: b.width / scale, height: b.height / scale, value: step.nodes.find(n => n.index === index)?.val ?? null });
  }, [trace, step, kind, reduced]);
  const select = (node: VisualEntity) => {
    setSelected(previous => previous.includes(node.id) ? previous.filter(id => id !== node.id) : graph ? [...previous.slice(-1), node.id] : [node.id]);
    setEditValue(String(node.val ?? ''));
  };
  const tone = (node: VisualEntity) => `algo-node diagram-card ${selected.includes(node.id) ? 'ring-2 ring-cyan-600 ring-offset-2 dark:ring-offset-slate-900' : ''} ${node.highlight_state === 'active' ? 'algo-node-active' : node.highlight_state === 'verified' ? 'algo-node-verified' : ''}`;
  const nodeProps = (node: VisualEntity) => ({ 'data-node-id': node.id, 'data-node-value': String(node.val), 'data-preview': targets?.ids.includes(node.id) ? targets.kind : undefined, 'aria-label': `Select ${graph ? 'vertex' : 'value'} ${node.val ?? 'empty slot'}`, 'aria-pressed': selected.includes(node.id), onClick: () => select(node) });
  const cell = (node: VisualEntity) => <button type="button" {...nodeProps(node)} data-slot={node.index} data-state={diagramState(node)} className={`${tone(node)} diagram-cell relative text-center`}>
    {kind === 'queue' && node.role_label.includes('FRONT') && <motion.span layoutId="queue-front-marker" transition={reduced ? { duration: 0 } : SPRING} className="pointer-events-none absolute -top-7 left-0 rounded-full bg-cyan-700 px-2 py-1 text-[12px] font-bold text-white">FRONT</motion.span>}
    {kind === 'queue' && node.role_label.includes('REAR') && <motion.span layoutId="queue-rear-marker" transition={reduced ? { duration: 0 } : SPRING} className="pointer-events-none absolute top-full right-0 mt-1 rounded-full bg-sage-700 px-2 py-1 text-[12px] font-bold text-white">REAR</motion.span>}
    <DiagramHeading node={node} />
    <AnimatePresence mode="popLayout" initial={false}><motion.strong key={String(node.val)} initial={{ opacity: 0, y: -18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: kind === 'stack' ? -40 : 18 }} transition={{ duration: reduced ? 0 : 0.5 }} data-card-value data-long-value={String(node.val).length > 6} className="diagram-card-value">{node.val ?? '∅'}</motion.strong></AnimatePresence>
    <DiagramReference node={node} />
  </button>;
  const gap = (index: number) => <button type="button" data-preview={preview?.params.operation === 'insert' && preview.params.insertIndex === index ? 'insert' : undefined} aria-label={`Insert at index ${index}`} disabled={!editable} className="insertion-gap" onClick={() => onInsert(index)}><Plus size={15} /></button>;
  const capacity = step.nodes.length;
  const currentIndex = selectedNode ? step.nodes.indexOf(selectedNode) : -1;
  const pair = selected.map(id => step.nodes.find(n => n.id === id)).filter(Boolean) as VisualEntity[];
  const canEditValue = kind === 'dynamic_array' && selectedNode?.val !== null;
  const transition = reduced ? { duration: 0 } : SPRING;
  const networkHeight = graph ? Math.max(360, step.nodes.length * 50) : Math.max(480, new Set(step.nodes.map(n => n.tree_y)).size * 170);
  const networkY = (node: VisualEntity) => graph ? node.tree_y! : node.tree_y! * (networkHeight - 104) / networkHeight;
  const drawEdges = (tree: boolean) => <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none" aria-label={tree ? 'Tree references' : 'Undirected graph edges'}>
    {step.edges.map(edge => {
      const from = step.nodes.find(n => n.id === edge.from_id), to = step.nodes.find(n => n.id === edge.to_id);
      if (!from || !to) return null;
      const active = from.highlight_state === 'active' || to.highlight_state === 'active';
      return <motion.line key={edge.id} data-edge={edge.id} data-preview-edge={!!targets && targets.ids.includes(from.id) && targets.ids.includes(to.id)} initial={{ pathLength: 0, opacity: 0 }} animate={{ x1: from.tree_x!, y1: networkY(from) + (tree ? 104 / networkHeight * 100 : 0), x2: to.tree_x!, y2: networkY(to), pathLength: 1, opacity: 1 }} transition={transition} stroke={active ? 'var(--diagram-edge-active)' : 'var(--diagram-edge)'} strokeWidth={active ? 0.8 : 0.45} strokeDasharray={active ? '2 1' : undefined} />;
    })}
    {graph && preview?.params.operation === 'add_edge' && targets?.ids.length === 2 && (() => {
      const a = step.nodes.find(node => node.id === targets.ids[0])!, b = step.nodes.find(node => node.id === targets.ids[1])!;
      return <line data-preview-edge="true" x1={a.tree_x!} y1={a.tree_y!} x2={b.tree_x!} y2={b.tree_y!} stroke="var(--diagram-edge-active)" strokeWidth="0.8" strokeDasharray="2 1" />;
    })()}
  </svg>;
  return <MotionConfig reducedMotion="user"><section aria-label="Algorithm visualization" aria-busy={false} className="visualization-panel play-panel min-w-0 overflow-hidden">
    <div aria-label="Visualization toolbar" role="group" className="visualization-toolbar border-b border-slate-200 px-4 py-3 sm:px-5 dark:border-slate-800">
      <h2 className="min-w-0 font-display text-sm font-bold">{title}</h2>
      {playback && <div className="visualization-playback">{playback}</div>}
      <div className="visualization-actions ml-auto flex shrink-0 items-center gap-2"><span className="execution-badge" data-status={step.execution_status.toLowerCase()}><StatusIcon size={16} aria-hidden="true" />{step.execution_status}</span>{toolbar}</div>
    </div>
    <div data-canvas-body className="canvas-body">
    {preview && <div data-operation-preview className="operation-preview" role="region" aria-label="Operation preview">
      <span className="preview-value" aria-label="Proposed value">{['insert', 'push', 'enqueue', 'add_vertex'].includes(preview.params.operation ?? '') ? preview.params.insertValue : <Activity size={20} aria-hidden="true" />}</span>
      <div className="min-w-0 flex-1"><strong>{preview.label}</strong><span>Preview</span></div>
      <button type="button" className="play-chip" aria-label="Run preview" onClick={onRunPreview}>Run</button>
      <button type="button" className="play-icon" aria-label="Cancel preview" onClick={onCancelPreview}><X size={20} aria-hidden="true" /></button>
    </div>}
    <CanvasViewport
      stageRef={stageRef}
      overlay={<CanvasState step={step} structure={kind} />}
      caption={
        <p data-step-caption className="canvas-step-caption" aria-live="polite">
          <span className="canvas-step-badge">Line {step.python_line}</span>
          <span className="canvas-step-text">{step.action_text}</span>
        </p>
      }
      label={`${kind} state ${step.execution_status === 'READY' ? 'at function entry on' : 'after'} line ${step.python_line}`}
    >
      {transfer && <motion.div key={step.step_index} data-transfer="element-copy" aria-hidden="true" style={{ width: transfer.width, height: transfer.height }} initial={{ left: transfer.fromX, top: transfer.y, opacity: 1, scale: 1 }} animate={{ left: transfer.toX, top: transfer.y, opacity: [1, 1, 0], scale: [1, 1.08, 1] }} transition={{ duration: 0.85, ease: 'easeInOut' }} className="pointer-events-none absolute z-10 flex flex-col items-center justify-center rounded-xl border-2 border-amber-500 bg-amber-100 text-amber-950 shadow-lg dark:bg-amber-950 dark:text-amber-100"><span className="font-mono text-xl font-bold">{transfer.value}</span><span className="text-[12px]">copy →</span></motion.div>}
      {step.nodes.length === 0 ? <div className="flex min-h-72 flex-col items-center justify-center gap-3 text-center text-slate-500 dark:text-slate-400"><span className="flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700"><Plus size={24} /></span><p className="text-sm">A little space for your next idea.</p><p className="text-xs">Try an example, or start with an empty structure.</p>{linked && gap(0)}</div>
        : graph || kind === 'binary_tree' ? <div className="relative mx-auto" style={{ width: graph ? Math.max(340, step.nodes.length * 50) : Math.max(360, step.nodes.length * 70), height: networkHeight }}>
          {drawEdges(!graph)}
          <AnimatePresence>{step.nodes.map(node => <motion.div key={node.id} initial={{ opacity: 0, scale: 0.5 }} animate={{ left: `${node.tree_x}%`, top: `${networkY(node)}%`, opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.5 }} transition={transition} className={`absolute ${graph ? '-translate-y-1/2' : ''} -translate-x-1/2 text-center`}>
            <button type="button" {...nodeProps(node)} data-vertex={graph ? node.val : undefined} data-state={diagramState(node)} className={`${tone(node)} ${graph ? 'diagram-orb' : 'diagram-tree-node'}`}>
              <DiagramHeading node={node} compact={graph} />
              <strong data-card-value className="diagram-card-value">{node.val}</strong>
              <DiagramReference node={node} vertex={graph} />
            </button>
          </motion.div>)}</AnimatePresence>
        </div> : linked ? <div className="diagram-sequence relative mx-auto min-h-80" style={{ width: step.nodes.length * linkedPitch + 44 }}>
          <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-label="Node references">
            <defs><marker id={markerId} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="context-stroke" /></marker></defs>
            {step.nodes.flatMap((node, i) => (['next_addr', ...(kind === 'doubly_linked_list' ? ['prev_addr'] : [])] as ('next_addr' | 'prev_addr')[]).map(field => {
              const target = step.nodes.findIndex(n => n.addr === node[field]);
              if (target < 0) return null;
              const width = linkedWidth, pitch = linkedPitch;
              const back = field === 'prev_addr';
              const x1 = 22 + i * pitch + (back ? 0 : width), x2 = 22 + target * pitch + (back ? width : 0);
              const y = (back ? 184 : 160) - (compactNodes ? 32 : 0);
              const bend = Math.abs(target - i) > 1 || (back ? target > i : target < i);
              return <motion.path key={`${node.id}-${field}`} data-edge={`${node.id}-${field}`} initial={{ opacity: 0, pathLength: 0 }} animate={{ d: bend ? `M ${x1} ${y} C ${x1} ${y-90}, ${x2} ${y-90}, ${x2} ${y}` : `M ${x1} ${y} L ${x2} ${y}`, opacity: 1, pathLength: 1 }} transition={transition} fill="none" stroke={node.highlight_state === 'active' ? 'var(--diagram-edge-active)' : 'var(--diagram-edge)'} strokeWidth="2" markerEnd={`url(#${markerId})`} />;
            }))}
          </svg>
          <AnimatePresence>{step.nodes.map((node, i) => <motion.div key={node.id} initial={{ opacity: 0, y: -55 }} animate={{ left: 22 + i * linkedPitch, y: node.lane === 'staging' ? -35 : 0, opacity: 1 }} exit={{ opacity: 0, y: 60 }} transition={transition} style={{ top: compactNodes ? 64 : 96 }} className="absolute">
            {editable && <div className="absolute -left-6 top-16">{gap(i)}</div>}
            <button type="button" {...nodeProps(node)} className={`rounded-xl text-left ${selected.includes(node.id) ? 'ring-2 ring-cyan-600 ring-offset-4 dark:ring-offset-slate-900' : ''}`}><LinkedNodeCard node={node} doubly={kind === 'doubly_linked_list'} /></button>
            {i === step.nodes.length - 1 && editable && <div className="absolute -right-8 top-16">{gap(i + 1)}</div>}
          </motion.div>)}</AnimatePresence>
        </div> : kind === 'hash_table' ? <div className="mx-auto max-w-xl space-y-2">{step.nodes.map(node => <motion.div layout key={node.id} transition={transition} className="flex items-center gap-3">
          <span className="w-7 shrink-0 text-right font-mono text-xs text-slate-500">{node.index}</span><ArrowRight size={14} className="shrink-0 text-slate-500" />
          <button type="button" {...nodeProps(node)} data-state={diagramState(node)} className={`${tone(node)} diagram-bucket min-w-0 flex-1 text-left`}>
            <DiagramHeading node={node} /><strong data-card-value className="diagram-card-value">{node.val ?? '∅'}</strong><DiagramReference node={node} />
          </button>
        </motion.div>)}</div> : kind === 'queue' && capacity <= 12 ? <div className="relative mx-auto my-8" style={{ width: Math.max(400, capacity * 70), height: Math.max(400, capacity * 70) }}>
          <div className="absolute inset-1/4 flex items-center justify-center rounded-full border-2 border-dashed border-slate-200 text-center text-xs text-slate-500 dark:border-slate-700">FIFO<br />↻ Wrap Around</div>
          {step.nodes.map((node, i) => { const angle = 2 * Math.PI * i / capacity - Math.PI / 2; return <motion.div key={node.id} animate={{ left: `${50 + 35 * Math.cos(angle)}%`, top: `${50 + 35 * Math.sin(angle)}%` }} transition={transition} className="absolute -translate-x-1/2 -translate-y-1/2">{cell(node)}</motion.div>; })}
        </div> : kind === 'stack' ? <div className="mx-auto flex w-52 flex-col-reverse gap-2 border-x-2 border-b-2 border-slate-300 p-3 dark:border-slate-600">
          <AnimatePresence mode="popLayout">{step.nodes.filter(n => n.val !== null).map(node => <motion.button type="button" key={node.id} {...nodeProps(node)} layout initial={{ opacity: 0, y: -60 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -60 }} transition={transition} data-state={diagramState(node)} className={`${tone(node)} diagram-stack-node`}><DiagramHeading node={node} /><strong data-card-value className="diagram-card-value">{node.val}</strong><DiagramReference node={node} /></motion.button>)}</AnimatePresence>
          {!step.nodes.some(n => n.val !== null) && <p className="py-10 text-center text-xs text-slate-500">Empty Stack</p>}
        </div> : <div className="diagram-sequence flex min-h-80 w-max min-w-full items-center justify-center gap-2">
          <AnimatePresence mode="popLayout">{step.nodes.map((node, i) => <motion.div key={node.id} layout transition={transition} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} className="flex items-center gap-2">
            {kind === 'dynamic_array' && i <= (trace.metadata.final_values as number[]).length && gap(i)}{cell(node)}
          </motion.div>)}</AnimatePresence>
          {kind === 'dynamic_array' && (trace.metadata.final_values as number[]).length === capacity && gap(capacity)}
        </div>}
    </CanvasViewport>
    </div>
    {(selectedNode || hasGraphTraversal) && <div data-canvas-details className="space-y-4 border-t border-slate-200 p-5 dark:border-slate-800">
      {hasGraphTraversal && <div className="flex flex-wrap gap-2 text-xs">{['order', 'queue'].filter(key => Array.isArray(step.variables?.[key])).map(key => <span key={key} className="rounded-lg bg-slate-100 px-3 py-2 dark:bg-slate-800"><strong>{key === 'order' ? 'Visited' : 'Waiting Queue'}:</strong> {(key === 'queue' ? (step.variables![key] as number[]).slice(Number(step.variables?.front ?? 0)) : step.variables![key] as number[]).join(' → ') || 'empty'}</span>)}{typeof step.variables?.stack === 'string' && <span className="rounded-lg bg-slate-100 px-3 py-2 dark:bg-slate-800"><strong>DFS Stack:</strong> {step.variables.stack.replace('items', 'iterator frames')}</span>}</div>}
      {selectedNode ? <div className="rounded-xl border border-cyan-200 bg-cyan-50 p-3 dark:border-cyan-800 dark:bg-cyan-950/50">
        <div className="flex items-start justify-between gap-2"><p className="text-xs"><strong>Selected:</strong> {selectedNode.val ?? 'Empty Slot'} · {selectedNode.role_label}</p><button type="button" className="play-icon" aria-label="Clear selection" onClick={() => setSelected([])}><X size={16} /></button></div>
        {editable ? <div className="mt-2 flex flex-wrap items-end gap-2">
          {canEditValue && <form className="flex flex-wrap items-end gap-2" onSubmit={e => { e.preventDefault(); onEdit(currentIndex, Number(editValue)); }}><label className="grid gap-1 text-xs">New Value<input className="play-input w-28" aria-label="Edit selected value" type="number" min={-1000000} max={1000000} step={1} required value={editValue} onChange={e => setEditValue(e.target.value)} /></label><button data-action="save-value" type="submit" className="play-chip">Save Value</button></form>}
          {['dynamic_array', 'singly_linked_list', 'doubly_linked_list'].includes(kind) && selectedNode.val !== null && <><button className="play-chip" onClick={() => onInsert(currentIndex)}>Insert Before</button><button className="play-chip" onClick={() => onAction('delete', { insertIndex: currentIndex })}>Delete Selected</button></>}
          {kind === 'binary_tree' && <><button className="play-chip" onClick={() => onAction('search', { insertValue: Number(selectedNode.val) })}>Search for {selectedNode.val}</button><button className="play-chip" onClick={() => onAction('delete', { insertValue: Number(selectedNode.val) })}>Delete Selected</button></>}
          {kind === 'stack' && <><button className="play-chip" onClick={() => onAction('pop')}>Pop Top</button><button className="play-chip" onClick={() => onAction('peek')}>Peek Top</button></>}
          {kind === 'queue' && <><button className="play-chip" onClick={() => onAction('dequeue')}>Dequeue Front</button><button className="play-chip" onClick={() => onAction('peek')}>Peek Front</button></>}
          {graph && <><button className="play-chip" onClick={() => onAction('bfs', { insertValue: Number(selectedNode.val) })}>BFS from {selectedNode.val}</button><button className="play-chip" onClick={() => onAction('dfs', { insertValue: Number(selectedNode.val) })}>DFS from {selectedNode.val}</button><button className="play-chip" onClick={() => onAction('remove_vertex', { insertValue: Number(selectedNode.val) })}>Remove Vertex</button>
            {pair.length === 2 ? <><button data-action="connect-vertices" className="play-chip" onClick={() => onAction('add_edge', { insertValue: Number(pair[0].val), targetVertex: Number(pair[1].val) })}>Connect {pair[0].val} ↔ {pair[1].val}</button><button className="play-chip" onClick={() => onAction('remove_edge', { insertValue: Number(pair[0].val), targetVertex: Number(pair[1].val) })}>Disconnect Pair</button></> : <p className="w-full pt-1 text-xs">Select a second vertex to connect or disconnect a pair.</p>}</>}
          {kind === 'hash_table' && <p className="text-xs">Use a key in the operation toolbar to search or change entries in this bucket.</p>}
        </div> : <p className="mt-2 text-xs">Finish playback to edit this structure. You can still inspect each element.</p>}
        <details className="play-details mt-3"><summary>Memory &amp; References</summary><p className="mt-2 break-all font-mono text-[12px]">Illustrative Address: {selectedNode.addr} {linked ? ` · next: ${selectedNode.next_addr ?? 'None'} · prev: ${selectedNode.prev_addr ?? 'None'}` : ''}</p></details>
      </div> : null}
    </div>}
  </section></MotionConfig>;
}
