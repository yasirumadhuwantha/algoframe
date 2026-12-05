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
  return <section aria-label="Steps playback" className="canvas-playback">
      <p className="canvas-step-count">{loading ? 'Preparing…' : locked ? 'Your Prediction' : <><span className="canvas-step-label">Step </span>{position + 1} / {total}</>}</p>
      <div className="canvas-playback-buttons">
        <button type="button" className="play-icon" disabled={unavailable} onClick={() => onNavigate(1)} aria-label="Reset to first step"><RotateCcw size={16} /></button>
        <button type="button" className="play-icon" disabled={unavailable || stepIndex === 1} onClick={() => onNavigate([...frames].reverse().find(index => index < stepIndex) ?? 1)} aria-label="Previous step"><ChevronLeft size={18} /></button>
        <button type="button" className="algo-primary flex h-11 w-11 shrink-0 items-center justify-center rounded-full" disabled={unavailable} onClick={onToggle} aria-label={playing ? 'Pause playback' : 'Play execution'}>{playing ? <Pause size={18} /> : <Play size={18} />}</button>
        <button type="button" className="play-icon" disabled={unavailable || stepIndex === trace?.steps.length} onClick={() => onNavigate(frames.find(index => index > stepIndex) ?? frames.at(-1)!)} aria-label="Next step"><ChevronRight size={18} /></button>
      </div>
      <input className="canvas-step-slider accent-sage-700 dark:accent-sage-400" type="range" min={1} max={total} value={position + 1} disabled={unavailable} onChange={e => onNavigate(frames[Number(e.target.value) - 1])} aria-label="Execution step" />
  </section>;
}
