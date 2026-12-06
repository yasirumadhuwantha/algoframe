import type { SimulationTrace } from '../types/traceTypes';

function plainTimeTag(notation: string): string {
  const lower = notation.toLowerCase();
  if (lower.includes('amortized')) return 'Usually instant · grows only when resizing';
  if (lower.includes('o(1)')) return 'Instant · constant time regardless of size';
  if (lower.includes('log')) return 'Fast · cuts the search space in half';
  if (lower.includes('o(h)')) return 'Scales with tree height (fast if balanced)';
  if (lower.includes('v') && lower.includes('e')) return 'Visits reachable vertices and edges once';
  return 'Scales linearly with the number of items';
}

function plainSpaceTag(notation: string): string {
  const lower = notation.toLowerCase();
  if (lower.includes('o(1)')) return 'Fixed extra memory · no extra buffer needed';
  if (lower.includes('o(h)')) return 'Extra memory tracks recursion or tree depth';
  return 'Extra memory grows with the structure size';
}

export function ComplexityPanel({ trace }: { trace: SimulationTrace }) {
  const a = trace.analysis;
  if (!a) return null;
  return <section aria-label="Complexity and execution analysis" className="space-y-3">
    <dl className="grid gap-4 sm:grid-cols-2">
      <div data-complexity-metric className="rounded-xl bg-slate-100 p-4 dark:bg-slate-800">
        <dt className="text-sm font-medium">Time · Worst Case</dt>
        <dd className="mt-2 font-mono text-xl font-semibold text-sage-800 dark:text-sage-200">{a.worst_time}</dd>
        <dd data-complexity-plain className="mt-1 text-xs text-slate-600 dark:text-slate-300">{plainTimeTag(a.worst_time)}</dd>
      </div>
      <div data-complexity-metric className="rounded-xl bg-slate-100 p-4 dark:bg-slate-800">
        <dt className="text-sm font-medium">Extra Space</dt>
        <dd className="mt-2 font-mono text-xl font-semibold text-lavender-700 dark:text-lavender-200">{a.auxiliary_space}</dd>
        <dd data-complexity-plain className="mt-1 text-xs text-slate-600 dark:text-slate-300">{plainSpaceTag(a.auxiliary_space)}</dd>
      </div>
    </dl>
    <details data-panel="analysis-details" className="pt-1 text-sm">
      <summary className="min-h-11 content-center font-medium">How This Is Calculated</summary>
      <div data-analysis-notes className="space-y-4 pt-3 leading-relaxed text-slate-600 dark:text-slate-300">
        <dl className="flex flex-wrap gap-x-6 gap-y-3">{[['Best Time', a.best_time], ['Average Time', a.average_time], ['Structure Storage', a.storage_space]].map(([name, cost]) => <div key={name}><dt>{name}</dt><dd className="font-mono font-semibold text-slate-950 dark:text-slate-50">{cost}</dd></div>)}</dl>
        <p>{a.time_note}</p><p>{a.space_note}</p>
        <p>This run: {a.executed_lines} Python line events; {a.initial_size} → {a.final_size} live entries. These counts describe the trace, not measured runtime.</p>
        <p>{a.memory_note}</p>
      </div>
    </details>
  </section>;
}
