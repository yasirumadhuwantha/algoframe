import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from 'lucide-react';
import type { SimulationTrace } from '../types/traceTypes';
interface Props {
  trace: SimulationTrace | null; stepIndex: number; playing: boolean; loading: boolean; locked: boolean;
  frames: number[];
  onNavigate: (step: number) => void; onToggle: () => void;
}
export function PlaybackBar({ trace, stepIndex, playing, loading, locked, frames, onNavigate, onToggle }: Props) {
  const unavailable = !trace || loading || locked;
  const position = Math.max(0, frames.findIndex(index => index >= stepIndex));
  const total = Math.max(1, frames.length);
  return <section aria-label="Steps playback" className="border-t border-slate-200 dark:border-slate-800">
    <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
      <p className="min-w-24 font-mono text-sm font-semibold">{loading ? 'Preparing…' : locked ? 'Your Prediction' : `Step ${position + 1} / ${total}`}</p>
      <div className="flex items-center gap-1">
        <button type="button" className="play-icon" disabled={unavailable} onClick={() => onNavigate(1)} aria-label="Reset to first step"><RotateCcw size={16} /></button>
        <button type="button" className="play-icon" disabled={unavailable || stepIndex === 1} onClick={() => onNavigate([...frames].reverse().find(index => index < stepIndex) ?? 1)} aria-label="Previous step"><ChevronLeft size={18} /></button>
        <button type="button" className="algo-primary flex h-11 w-11 items-center justify-center rounded-full" disabled={unavailable} onClick={onToggle} aria-label={playing ? 'Pause playback' : 'Play execution'}>{playing ? <Pause size={18} /> : <Play size={18} />}</button>
        <button type="button" className="play-icon" disabled={unavailable || stepIndex === trace?.steps.length} onClick={() => onNavigate(frames.find(index => index > stepIndex) ?? frames.at(-1)!)} aria-label="Next step"><ChevronRight size={18} /></button>
      </div>
      <input className="order-last h-5 w-full min-w-0 accent-sage-700 md:order-none md:w-auto md:flex-1 dark:accent-sage-400" type="range" min={1} max={total} value={position + 1} disabled={unavailable} onChange={e => onNavigate(frames[Number(e.target.value) - 1])} aria-label="Execution step" />
    </div>
  </section>;
}
