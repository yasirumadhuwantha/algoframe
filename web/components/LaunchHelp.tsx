import { BookOpen, Eye, Play, MousePointerClick, ExternalLink } from 'lucide-react';
import { readPreference, writePreference } from '../data/preferences';
import { useState } from 'react';

export function LaunchHelp({ onDone }: { onDone: () => void }) {
  const [diagnostics, setDiagnostics] = useState(() => readPreference('diagnostics') !== 'off');
  return <div className="launch-help space-y-5">
    <ol className="quick-start-steps">
      <li data-guide-step tabIndex={-1}><BookOpen aria-hidden="true" /><div><h3>Choose an Operation</h3><p>Open Operations, choose an action, and enter your values.</p></div></li>
      <li data-guide-step tabIndex={-1}><Play aria-hidden="true" /><div><h3>Run or Preview</h3><p>Preview highlights the target. Run shows the actual Python execution.</p></div></li>
      <li data-guide-step tabIndex={-1}><MousePointerClick aria-hidden="true" /><div><h3>Inspect the Changes</h3><p>Step through playback, select a node, or reveal Python. Undo restores your previous structure.</p></div></li>
    </ol>
    <section aria-label="Canvas navigation"><h3 className="font-semibold">Move Around the Canvas</h3><p>Drag the background to pan. Pinch or use Ctrl / Cmd + scroll to zoom. Fit to View brings the whole diagram back.</p><p>Focus the canvas and use arrow keys to pan. Outside controls: Space plays or pauses, R replays, and C toggles Python.</p></section>
    <button type="button" className="algo-primary inline-flex min-h-11 items-center gap-2 rounded-xl px-4" aria-label="Dismiss quick start" onClick={onDone}><Eye size={18} aria-hidden="true" />Got It</button>
    <section className="diagnostics-settings"><h3 className="font-semibold">Help Improve AlgoFrame</h3><label className="flex items-start gap-3"><input type="checkbox" className="mt-1 h-5 w-5 accent-sage-700" checked={diagnostics} onChange={event => { const enabled = event.currentTarget.checked; setDiagnostics(enabled); writePreference('diagnostics', enabled ? 'on' : 'off'); window.dispatchEvent(new CustomEvent('algoframe:diagnostics', { detail: { enabled } })); }} /><span>Share basic performance and error counts.<span className="block text-sm text-slate-500 dark:text-slate-400">Diagnostic payloads contain no input values, shared links, identifiers or code. Browser Do Not Track is respected.</span></span></label></section>
    <a className="play-chip inline-flex" href="https://github.com/yasirumadhuwantha/algoframe/issues/new?title=AlgoFrame%20Feedback" target="_blank" rel="noopener noreferrer"><ExternalLink size={18} aria-hidden="true" />Report an Issue</a>
  </div>;
}
