import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Maximize2, Minus, Plus, RotateCcw, CircleHelp, X } from 'lucide-react';
import { readPreference, writePreference } from '../data/preferences';

const clamp = (value: number) => Math.max(.02, Math.min(2, value));
export function CanvasViewport({ children, overlay, caption, stageRef, label }: { children: ReactNode; overlay?: ReactNode; caption?: ReactNode; stageRef: RefObject<HTMLDivElement | null>; label: string }) {
  const content = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [showHint, setShowHint] = useState(() => readPreference('canvasHintDismissed') !== 'true');
  const zoomRef = useRef(zoom); zoomRef.current = zoom;
  const fitMode = useRef(false);
  const [size, setSize] = useState({ width: 1, height: 320, viewport: 1, availableHeight: 320 });
  const pending = useRef<{ x: number; y: number; atX: number; atY: number } | null>(null);
  const pan = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const pinch = useRef<{ distance: number; zoom: number; x: number; y: number } | null>(null);
  const measure = () => {
    const stage = stageRef.current, world = content.current;
    if (!stage || !world) return;
    const style = getComputedStyle(stage);
    const viewport = Math.max(1, stage.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight));
    // Fixed-height canvas viewport keeps frame dimensions stable across zoom levels.
    const availableHeight = Math.max(1, stage.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom));
    const next = { width: Math.max(viewport, world.scrollWidth), height: Math.max(1, world.scrollHeight), viewport, availableHeight };
    setSize(old => Object.keys(next).every(key => Math.abs(old[key as keyof typeof old] - next[key as keyof typeof next]) < 1) ? old : next);
    if (fitMode.current) setZoom(clamp(Math.min(1, viewport / next.width, availableHeight / next.height)));
  };
  useLayoutEffect(measure, [children, size.viewport]);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(measure);
    if (stageRef.current) observer.observe(stageRef.current);
    if (content.current) observer.observe(content.current);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    const stage = stageRef.current, point = pending.current;
    if (stage && point) {
      const style = getComputedStyle(stage);
      stage.scrollLeft = point.x * zoom + (content.current?.offsetLeft ?? 0) + parseFloat(style.paddingLeft) - point.atX;
      stage.scrollTop = point.y * zoom + (content.current?.offsetTop ?? 0) + parseFloat(style.paddingTop) - point.atY;
      pending.current = null;
    }
  }, [zoom]);
  const changeZoom = (next: number) => {
    const stage = stageRef.current;
    fitMode.current = false;
    if (stage) delete stage.dataset.fit;
    if (stage && content.current) {
      const a = stage.getBoundingClientRect(), b = content.current.getBoundingClientRect();
      pending.current = { x: (a.left + stage.clientWidth / 2 - b.left) / zoomRef.current, y: (a.top + stage.clientHeight / 2 - b.top) / zoomRef.current, atX: stage.clientWidth / 2, atY: stage.clientHeight / 2 };
    }
    setZoom(clamp(next));
  };
  const fit = () => {
    fitMode.current = true;
    pending.current = null;
    if (stageRef.current) stageRef.current.dataset.fit = 'true';
    measure();
    stageRef.current?.scrollTo(0, 0);
    stageRef.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  };
  const reset = () => { fitMode.current = false; pending.current = null; if (stageRef.current) delete stageRef.current.dataset.fit; setZoom(1); stageRef.current?.scrollTo(0, 0); };
  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const point = (event: TouchEvent) => {
      const [a, b] = Array.from(event.touches), rect = stage.getBoundingClientRect();
      return { distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x: (a.clientX + b.clientX) / 2 - rect.left, y: (a.clientY + b.clientY) / 2 - rect.top };
    };
    const start = (event: TouchEvent) => {
      if (event.touches.length !== 2) return;
      if (event.cancelable) event.preventDefault(); const p = point(event); fitMode.current = false; delete stage.dataset.fit;
      const a = stage.getBoundingClientRect(), b = content.current!.getBoundingClientRect();
      pinch.current = { distance: p.distance, zoom: zoomRef.current, x: (a.left + p.x - b.left) / zoomRef.current, y: (a.top + p.y - b.top) / zoomRef.current };
    };
    const move = (event: TouchEvent) => {
      if (event.touches.length !== 2 || !pinch.current) return;
      if (event.cancelable) event.preventDefault(); const p = point(event), initial = pinch.current;
      pending.current = { x: initial.x, y: initial.y, atX: p.x, atY: p.y };
      setZoom(clamp(initial.zoom * p.distance / Math.max(1, initial.distance)));
    };
    const end = () => { pinch.current = null; };
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      event.stopPropagation();
      fitMode.current = false;
      delete stage.dataset.fit;
      const rect = stage.getBoundingClientRect();
      const atX = event.clientX - rect.left;
      const atY = event.clientY - rect.top;
      const currentZoom = zoomRef.current;
      const contentRect = content.current?.getBoundingClientRect();
      if (contentRect) {
        pending.current = {
          x: (event.clientX - contentRect.left) / currentZoom,
          y: (event.clientY - contentRect.top) / currentZoom,
          atX,
          atY,
        };
      }
      const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
      const nextZoom = clamp(currentZoom * Math.exp(-delta * 0.002));
      zoomRef.current = nextZoom;
      setZoom(nextZoom);
    };
    stage.addEventListener('touchstart', start, { passive: false }); stage.addEventListener('touchmove', move, { passive: false }); stage.addEventListener('touchend', end); stage.addEventListener('touchcancel', end);
    stage.addEventListener('wheel', onWheel, { passive: false });
    return () => { stage.removeEventListener('touchstart', start); stage.removeEventListener('touchmove', move); stage.removeEventListener('touchend', end); stage.removeEventListener('touchcancel', end); stage.removeEventListener('wheel', onWheel); };
  }, []);
  return <div className="canvas-view-shell">
    <div className="canvas-view-tools">
      {caption}
      <div className="canvas-zoom-tools" role="group" aria-label="Canvas view controls">
        <button type="button" className="play-icon" aria-label="Fit to View" title="Fit to View" onClick={fit}><Maximize2 size={20} aria-hidden="true" /></button>
        <button type="button" className="play-icon" aria-label="Zoom out" title="Zoom Out" disabled={zoom <= .02} onClick={() => changeZoom(zoom / 1.2)}><Minus size={20} aria-hidden="true" /></button>
        <output aria-label="Canvas zoom" className="canvas-zoom-value">{Math.round(zoom * 100)}%</output>
        <button type="button" className="play-icon" aria-label="Zoom in" title="Zoom In" disabled={zoom >= 2} onClick={() => changeZoom(zoom * 1.2)}><Plus size={20} aria-hidden="true" /></button>
        <button type="button" className="play-icon" aria-label="Reset canvas view" title="Reset View" onClick={reset}><RotateCcw size={20} aria-hidden="true" /></button>

      </div>
    </div>
    {!showHint && <button type="button" className="play-icon canvas-help-trigger" aria-label="Canvas navigation help" title="Canvas Navigation Tips" aria-expanded={showHint} onClick={() => setShowHint(value => !value)}><CircleHelp size={20} aria-hidden="true" /></button>}
    {showHint && <aside id="canvas-navigation-hint" className="canvas-navigation-hint"><p><span className="sm:hidden">Drag to pan. Pinch to zoom.</span><span className="hidden sm:inline">Drag to pan. Pinch or Ctrl / Cmd + scroll to zoom. Use Fit to View to see everything.</span></p><button type="button" className="play-icon" aria-label="Dismiss canvas hint" title="Dismiss Canvas Hint" onClick={() => { setShowHint(false); writePreference('canvasHintDismissed', 'true'); }}><X size={20} aria-hidden="true" /></button></aside>}
    <div ref={stageRef} data-canvas-stage data-zoom={zoom} className="algo-dot-grid canvas-viewport" tabIndex={0} role="region" aria-label={label}
      onKeyDown={event => {
        if (event.target !== event.currentTarget) return;
        const offsets: Record<string, [number, number]> = { ArrowLeft: [-40, 0], ArrowRight: [40, 0], ArrowUp: [0, -40], ArrowDown: [0, 40] };
        if (offsets[event.key]) { event.preventDefault(); event.stopPropagation(); const [x, y] = offsets[event.key]; event.currentTarget.scrollBy(x, y); }
      }}
      onPointerDown={event => {
        if (event.pointerType !== 'mouse' || event.button !== 0 || (event.target as HTMLElement).closest('button,input,a,summary')) return;
        pan.current = { x: event.clientX, y: event.clientY, left: event.currentTarget.scrollLeft, top: event.currentTarget.scrollTop };
        event.currentTarget.setPointerCapture(event.pointerId); event.currentTarget.dataset.panning = 'true';
      }} onPointerMove={event => {
        if (!pan.current) return;
        event.currentTarget.scrollLeft = pan.current.left - event.clientX + pan.current.x;
        event.currentTarget.scrollTop = pan.current.top - event.clientY + pan.current.y;
      }} onPointerUp={event => { pan.current = null; delete event.currentTarget.dataset.panning; if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); }}
      onPointerCancel={event => { pan.current = null; delete event.currentTarget.dataset.panning; }}>
      <div className="canvas-scaled-world" style={{ width: Math.max(size.viewport, size.width * zoom), height: Math.max(size.availableHeight, size.height * zoom) }}>
        <div ref={content} data-diagram-content style={{ width: size.viewport, transform: `scale(${zoom})`, left: Math.max(0, (size.viewport - size.width * zoom) / 2), top: fitMode.current ? Math.max(0, (size.availableHeight - size.height * zoom) / 2) : 0 }}>{children}</div>
      </div>
    </div>
    {overlay}
  </div>;
}
