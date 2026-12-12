import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { requestSimulation, SimulationError } from '../web/data/request';
import { reportDiagnostic } from '../web/data/diagnostics';
import { RequestNotice } from '../web/components/RequestNotice';
import { LaunchHelp } from '../web/components/LaunchHelp';
import { Dropdown } from '../web/components/Dropdown';
import { StructureNav } from '../web/components/StructureNav';
import { WorkspacePanel } from '../web/components/WorkspacePanel';
import { HoverLift } from '../web/components/HoverLift';
import { useContentReveal } from '../web/hooks/useContentReveal';
import { GitHubLink } from '../web/components/GitHubLink';
import { ArrowRight, BookOpen, Brain, Gauge, CircleHelp, Undo2, Redo2, Share2, Copy, SlidersHorizontal, CodeXml, FlaskConical, Moon, MousePointerClick, Sparkles, Sun, ArrowRightLeft } from 'lucide-react';
const PythonCodeBox = lazy(() => import('../web/components/PythonCodeBox').then(module => ({ default: module.PythonCodeBox })));
import { LearningCanvas } from '../web/components/LearningCanvas';
import { ComplexityPanel } from '../web/components/ComplexityPanel';
import { OperationForm } from '../web/components/OperationForm';
import { PlaybackBar } from '../web/components/PlaybackBar';
import { PredictionCard } from '../web/components/PredictionCard';
const ComparisonLab = lazy(() => import('../web/components/ComparisonLab').then(module => ({ default: module.ComparisonLab })));
import { LESSONS } from '../web/data/curriculum';
import { hasPositionChoices, operationLabel } from '../web/data/operations';
import type { OperationPosition } from '../web/data/operations';
import { validateOperation, type FieldErrors } from '../web/data/validation';
import { makeShareURL, readSharedExample } from '../web/data/sharing';
import { useOperationHistory } from '../web/hooks/useOperationHistory';
import { readPreference, writePreference } from '../web/data/preferences';
import type { Lesson } from '../web/data/curriculum';
import { conceptFrames, exampleParams, experimentsFor, makePrediction, nextOperation } from '../web/data/playground';
import type { ExperienceMode, Prediction, StepMode } from '../web/data/playground';
import type { SimulationParams, SimulationTrace } from '../web/types/traceTypes';

type LoadArgs = [SimulationParams, 'preview' | 'setup' | 'run', 'operations' | 'learning' | 'share' | 'help' | null, string | undefined, OperationPosition];

export default function App() {
  const workspaceRef = useRef<HTMLElement | null>(null);
  useContentReveal(workspaceRef);
  const [shared] = useState(() => readSharedExample(window.location.search));
  const history = useOperationHistory();
  const [lesson, setLesson] = useState<Lesson>(() => {
    if (shared.example) return LESSONS.find(item => item.id === shared.example!.replay.structure)!;
    const saved = readPreference('lesson');
    return LESSONS.find(item => item.id === saved) ?? LESSONS[0];
  });
  const initialLesson = useRef(lesson);
  const [draft, setDraft] = useState(lesson.defaults);
  const [operationPosition, setOperationPosition] = useState<OperationPosition>('index');
  const [traceOperationLabel, setTraceOperationLabel] = useState<string>();
  const [valuesText, setValuesText] = useState('');
  const [edgesText, setEdgesText] = useState('');
  const [definitionMode, setDefinitionMode] = useState<'empty' | 'custom'>('empty');
  const customValues = useRef(lesson.exampleValues.join(', '));
  const customEdges = useRef(lesson.id === 'graph' ? '0-1, 0-2, 1-3, 2-4' : '');
  const [trace, setTrace] = useState<SimulationTrace | null>(null);
  const [executionId, setExecutionId] = useState(0);
  const [stepIndex, setStepIndex] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<0.5 | 1 | 2>(1);
  const [isDefined, setIsDefined] = useState(false);
  const [showCode, setShowCode] = useState(false);
  const [showComparison, setShowComparison] = useState(false);
  const [activePanel, setActivePanel] = useState<'operations' | 'learning' | 'share' | 'help' | null>(null);
  const [operationFocus, setOperationFocus] = useState('[aria-label="Operation"]');
  const operationsTrigger = useRef<HTMLButtonElement | null>(null);
  const shareTrigger = useRef<HTMLButtonElement | null>(null);
  const [shareLink, setShareLink] = useState('');
  const [shareMessage, setShareMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [preview, setPreview] = useState<{ params: SimulationParams; label: string; position: OperationPosition } | null>(null);
  const learningTrigger = useRef<HTMLButtonElement | null>(null);
  const [mode, setMode] = useState<ExperienceMode>('learn');
  const modeRef = useRef(mode); modeRef.current = mode;
  const [stepMode, setStepMode] = useState<StepMode>('concepts');
  const [prediction, setPrediction] = useState<Prediction | null>(null);
  const [dark, setDark] = useState(() => readPreference('theme') === 'dark');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const retryJob = useRef<LoadArgs | null>(null);
  const [retryable, setRetryable] = useState(false);
  const [retryAt, setRetryAt] = useState(0);
  const helpTrigger = useRef<HTMLButtonElement | null>(null);
  const [guideDismissed, setGuideDismissed] = useState(() => readPreference('quickStartDismissed') === 'true');
  const [experimentNote, setExperimentNote] = useState('');
  const controller = useRef<AbortController | null>(null);
  const codeRef = useRef<HTMLElement | null>(null);
  const headerRef = useRef<HTMLElement | null>(null);
  const themeTransition = useRef<ViewTransition | null>(null);
  const themeAnimation = useRef<Animation | null>(null);
  const themeRequest = useRef(0);
  const step = trace?.steps[stepIndex - 1];
  const frames = useMemo(() => trace ? stepMode === 'concepts' ? conceptFrames(trace) : trace.steps.map(s => s.step_index) : [1], [trace, stepMode]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    writePreference('theme', dark ? 'dark' : 'light');
  }, [dark]);
  useEffect(() => { writePreference('lesson', lesson.id); }, [lesson.id]);
  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const measure = () => document.documentElement.style.setProperty('--app-header-height', `${header.getBoundingClientRect().height}px`);
    const observer = new ResizeObserver(measure);
    measure(); observer.observe(header);
    return () => observer.disconnect();
  }, []);
  const load = useCallback(async (params: SimulationParams, intent: 'preview' | 'setup' | 'run' = 'run', panelToClose: 'operations' | 'learning' | 'share' | 'help' | null = null, submittedLabel?: string, replayPosition: OperationPosition = 'index') => {
    controller.current?.abort();
    const request = new AbortController(); controller.current = request;
    setLoading(true); setError(null); setRetryable(false); setRetryAt(0); setFieldErrors({});
    const started = performance.now(); setPreview(null); setPlaying(false); setPrediction(null);
    try {
      const data = await requestSimulation(params, { signal: request.signal });
      reportDiagnostic('simulation_ms', performance.now() - started);
      if (request.signal.aborted) return false;
      if (panelToClose) setActivePanel(current => current === panelToClose ? null : current);
      const label = submittedLabel ?? operationLabel(params.structure, params.operation ?? 'define');
      const state: SimulationParams = { ...params, values: data.metadata.final_values as number[],
        edges: (data.metadata.edges as number[][] | undefined) ?? params.edges,
        capacity: typeof data.metadata.capacity === 'number' ? data.metadata.capacity : params.capacity,
        frontIndex: typeof data.metadata.front === 'number' ? data.metadata.front : params.frontIndex };
      history.record({ trace: data, state, replay: params, label, defined: intent !== 'preview', replayPosition }, ['define', 'insert', 'delete', 'push', 'pop', 'enqueue', 'dequeue', 'add_vertex', 'remove_vertex', 'add_edge', 'remove_edge'].includes(params.operation ?? ''));
      setTrace(data); setTraceOperationLabel(label); setExecutionId(value => value + 1);
      const quick = intent === 'setup' || modeRef.current === 'explore';
      const challenge = intent === 'run' && modeRef.current === 'predict' ? makePrediction(params, data) : null;
      setPrediction(challenge);
      setStepIndex(intent === 'preview' || challenge ? 1 : quick ? data.steps.length : 1);
      setPlaying(intent === 'run' && !quick && !challenge && data.steps.length > 1);
      if (intent !== 'preview') {
        setIsDefined(true);
        const nextText = (data.metadata.final_values as number[]).join(', ');
        setValuesText(nextText); customValues.current = nextText; setDefinitionMode('custom');
        const nextEdges = (data.metadata.edges as number[][] | undefined)?.map(([u, v]) => `${u}-${v}`).join(', ');
        if (nextEdges !== undefined) { setEdgesText(nextEdges); customEdges.current = nextEdges; }
        setDraft(prev => ({ ...prev,
          ...(intent === 'setup' && params.operation === 'define' ? { operation: nextOperation(params.structure) } : {}),
          ...(typeof data.metadata.capacity === 'number' ? { capacity: data.metadata.capacity } : {}),
          ...(typeof data.metadata.front === 'number' ? { frontIndex: data.metadata.front } : {}),
        }));
      }
      return true;
    } catch (e) {
      if (!request.signal.aborted) {
        setError(e instanceof Error ? e.message : 'Unable to load the operation');
        setRetryable(e instanceof SimulationError && e.retryable);
        setRetryAt(Date.now() + (e instanceof SimulationError ? e.retryAfter * 1000 : 0));
        retryJob.current = [params, intent, panelToClose, submittedLabel, replayPosition];
        reportDiagnostic('simulation_ms', performance.now() - started); reportDiagnostic('simulation_failed', 1);
      }
      return false;
    }
    finally { if (!request.signal.aborted) setLoading(false); }
  }, []);
  useEffect(() => {
    if (shared.example) {
      const example = shared.example;
      void load(example.replay, 'setup', null, operationLabel(example.replay.structure, example.replay.operation ?? 'define', example.replayPosition), example.replayPosition).then(success => {
        if (!success) return;
        setDraft(example.draft); setOperationPosition(example.position); setDefinitionMode('custom');
        setValuesText(example.draft.values.join(', ')); customValues.current = example.draft.values.join(', ');
        const edges = example.draft.edges?.map(pair => pair.join('-')).join(', ') ?? '';
        setEdgesText(edges); customEdges.current = edges;
      });
    } else void load(exampleParams(initialLesson.current), 'setup');
    return () => controller.current?.abort();
  }, [load]);
  useEffect(() => {
    if (!Object.keys(fieldErrors).length || activePanel !== 'operations') return;
    const frame = requestAnimationFrame(() => document.querySelector<HTMLElement>('#operations-panel [aria-invalid="true"]')?.focus());
    return () => cancelAnimationFrame(frame);
  }, [fieldErrors, activePanel]);
  useEffect(() => {
    if (!playing || !trace || prediction) return;
    if (stepIndex >= trace.steps.length) { setPlaying(false); return; }
    const timer = window.setTimeout(() => setStepIndex(frames.find(index => index > stepIndex) ?? trace.steps.length), Math.round(900 / speed));
    return () => window.clearTimeout(timer);
  }, [playing, trace, speed, frames, stepIndex, prediction]);
  const navigate = (next: number) => {
    if (prediction || loading || !trace) return;
    setPreview(null); setPlaying(false); setStepIndex(Math.max(1, Math.min(trace.steps.length, next)));
  };
  const togglePlayback = () => {
    if (prediction || loading || !trace) return;
    setPreview(null);
    if (stepIndex === trace.steps.length) setStepIndex(1);
    setPlaying(value => !value);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]') || (e.target as HTMLElement).closest('input, textarea, select, button, a[href], summary, [contenteditable="true"]')) return;
      if (e.key.toLowerCase() === 'c') { e.preventDefault(); setShowCode(value => !value); }
      else if (trace && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
        e.preventDefault(); navigate(e.key === 'ArrowRight' ? frames.find(index => index > stepIndex) ?? trace.steps.length : [...frames].reverse().find(index => index < stepIndex) ?? 1);
      } else if (e.key === ' ') { e.preventDefault(); togglePlayback(); }
      else if (e.key.toLowerCase() === 'r') { e.preventDefault(); navigate(1); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [trace, stepIndex, frames, prediction, loading]);
  const chooseLesson = (next: Lesson) => {
    history.clear(); setPreview(null); setFieldErrors({});
    const address = new URL(window.location.href); if (address.searchParams.has('example')) { address.searchParams.delete('example'); window.history.replaceState(null, '', address); }
    setActivePanel(null); window.scrollTo({ top: 0, behavior: 'instant' });
    setLesson(next); setDraft(next.defaults); setOperationPosition('index'); setTraceOperationLabel(undefined); setDefinitionMode('empty'); setIsDefined(false);
    setValuesText(''); setEdgesText(''); setTrace(null); setPrediction(null); setExperimentNote('');
    customValues.current = next.exampleValues.join(', ');
    customEdges.current = next.id === 'graph' ? '0-1, 0-2, 1-3, 2-4' : '';
    void load(exampleParams(next), 'setup');
  };
  const chooseDefinition = (next: 'empty' | 'custom') => {
    setDefinitionMode(next); setValuesText(next === 'empty' ? '' : customValues.current); setEdgesText(next === 'empty' ? '' : customEdges.current);
  };
  const chooseOperation = (operation: string, position: OperationPosition = 'index') => {
    if (!lesson.operations.includes(operation) || (position !== 'index' && !hasPositionChoices(lesson.id, operation))) return;
    if (!isDefined && operation !== 'define') return;
    setPlaying(false); setPrediction(null); if (trace && isDefined) setStepIndex(trace.steps.length);
    setOperationPosition(position); setFieldErrors({}); setPreview(null);
    setDraft(value => ({ ...value, operation }));
    if (operation === 'define') chooseDefinition(definitionMode);
  };
  const prepare = (params: SimulationParams, note = '') => {
    setOperationPosition('index'); setPreview(null); setFieldErrors({});
    setDraft({ ...params, operation: params.operation === 'define' ? nextOperation(params.structure) : params.operation });
    setDefinitionMode('custom'); setValuesText(params.values.join(', '));
    setEdgesText(params.edges?.map(([u, v]) => `${u}-${v}`).join(', ') ?? ''); setExperimentNote(note);
    void load(params, params.operation === 'define' ? 'setup' : 'run', activePanel);
  };
  const parseInputs = (patch: Partial<SimulationParams> = {}, position = operationPosition): SimulationParams | null => {
    const result = validateOperation(lesson, { ...draft, ...patch }, valuesText, edgesText, definitionMode, position);
    setFieldErrors(result.errors);
    if (!result.params) { setActivePanel('operations'); return null; }
    setError(null); return result.params;
  };
  const run = () => { const params = parseInputs(); if (params) { setExperimentNote(''); void load(params, 'run', 'operations', operationLabel(lesson.id, params.operation ?? 'define', operationPosition), operationPosition); } };
  const directAction = (operation: string, patch: Partial<SimulationParams> = {}) => {
    const params = parseInputs({ ...patch, operation }, 'index'); if (!params || !isDefined || loading) return;
    const next = params;
    setDraft(next); setOperationPosition('index'); setExperimentNote(''); void load(next);
  };
  const insertAt = (index: number) => {
    chooseOperation('insert'); setDraft(value => ({ ...value, operation: 'insert', insertIndex: index }));
    setOperationFocus('[aria-label="Value"]');
    setActivePanel('operations');
  };
  const editAt = (index: number, value: number) => {
    const params = parseInputs({ operation: 'define' }, 'index'); if (!params || !Number.isInteger(value) || Math.abs(value) > 1000000) return;
    const values = [...params.values]; values[index] = value;
    prepare({ ...params, operation: 'define', values }, 'Value updated. Try an operation on your edited array.');
  };
  const changeMode = (next: ExperienceMode) => { setMode(next); setPrediction(null); setPlaying(false); if (next === 'explore' && trace && isDefined) setStepIndex(trace.steps.length); };
  const reset = () => {
    setOperationPosition('index');
    setIsDefined(false); setDefinitionMode('empty'); setValuesText(''); setEdgesText(''); setDraft(lesson.defaults); setPrediction(null); setExperimentNote('');
    void load(lesson.defaults, 'preview');
  };
  const previewOperation = () => {
    const params = parseInputs(); if (!params || !trace || loading) return;
    setPlaying(false); setPrediction(null); setStepIndex(trace.steps.length);
    setPreview({ params, label: operationLabel(lesson.id, params.operation ?? 'define', operationPosition), position: operationPosition }); setActivePanel(null);
  };
  const restoreHistory = (direction: -1 | 1) => {
    const snapshot = history.move(direction); if (!snapshot) return;
    setPreview(null); setFieldErrors({}); setError(null); setPlaying(false); setPrediction(null); setActivePanel(null);
    setTrace(snapshot.trace); setTraceOperationLabel(snapshot.label); setExecutionId(value => value + 1);
    setStepIndex(snapshot.defined ? snapshot.trace.steps.length : 1); setIsDefined(snapshot.defined); setDefinitionMode(snapshot.defined ? 'custom' : 'empty');
    setValuesText(snapshot.state.values.join(', ')); customValues.current = snapshot.state.values.join(', ');
    const edges = snapshot.state.edges?.map(pair => pair.join('-')).join(', ') ?? ''; setEdgesText(edges); customEdges.current = edges;
    setDraft(current => ({ ...current, capacity: snapshot.state.capacity, frontIndex: snapshot.state.frontIndex,
      operation: snapshot.defined ? current.operation === 'define' ? nextOperation(lesson.id) : current.operation : 'define' }));
  };
  const shareExample = () => {
    const params = parseInputs(); const current = history.current.current; const snapshot = current.entries[current.index];
    if (!params || !snapshot) return;
    try {
      setShareLink(makeShareURL(window.location.href, { replay: snapshot.replay, draft: params, position: operationPosition, replayPosition: snapshot.replayPosition }));
      setShareMessage(''); setActivePanel('share');
    } catch (failure) { setShareMessage(failure instanceof Error ? failure.message : 'Unable to share this example.'); setShareLink(''); setActivePanel('share'); }
  };
  const copyShareLink = async () => {
    try { await navigator.clipboard.writeText(shareLink); setShareMessage('Link copied.'); }
    catch { const field = document.querySelector<HTMLInputElement>('[aria-label="Example link"]'); field?.focus(); field?.select(); setShareMessage('Select and copy the link above.'); }
  };
  const toggleTheme = (e: React.MouseEvent<HTMLButtonElement>) => {
    const nextDark = !dark;
    const root = document.documentElement;
    const apply = () => { setDark(nextDark); root.classList.toggle('dark', nextDark); };
    const requestId = ++themeRequest.current;
    const previous = themeTransition.current;
    themeAnimation.current?.cancel();
    themeAnimation.current = null;
    if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      themeTransition.current = null;
      delete root.dataset.themeTransition;
      apply(); return;
    }
    const rect = e.currentTarget.getBoundingClientRect(), x = e.clientX || rect.left + rect.width / 2, y = e.clientY || rect.top + rect.height / 2;
    const radius = Math.ceil(Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))) + 1;
    const collapsed = `circle(0px at ${x}px ${y}px)`;
    const expanded = `circle(${radius}px at ${x}px ${y}px)`;
    const begin = () => {
      if (themeRequest.current !== requestId) return;
      root.dataset.themeTransition = nextDark ? 'dark' : 'light';
      const transition = document.startViewTransition(() => {
        if (themeRequest.current === requestId) flushSync(apply);
      });
      themeTransition.current = transition;
      void transition.ready.then(() => {
        if (themeRequest.current !== requestId) return;
        themeAnimation.current = root.animate({ clipPath: nextDark ? [collapsed, expanded] : [expanded, collapsed] }, {
          duration: 750, easing: 'cubic-bezier(.22,.61,.36,1)',
          pseudoElement: nextDark ? '::view-transition-new(root)' : '::view-transition-old(root)',
        });
      }).catch(() => {});
      const cleanup = () => {
        if (themeTransition.current !== transition) return;
        themeTransition.current = null;
        themeAnimation.current = null;
        delete root.dataset.themeTransition;
      };
      void transition.finished.then(cleanup, cleanup);
    };
    if (previous) void previous.finished.then(begin, begin);
    else begin();
  };
  const modes = [
    { id: 'learn' as const, label: 'Learn', icon: BookOpen, description: 'Follow the changes, one key step at a time.' },
    { id: 'explore' as const, label: 'Explore', icon: MousePointerClick, description: 'Build, edit, and experiment. Results appear immediately.' },
    { id: 'predict' as const, label: 'Predict', icon: Brain, description: 'Make a prediction, then watch the algorithm explain it.' },
  ];
  const complete = !!trace && stepIndex === trace.steps.length;
  const requestNotice = error ? <RequestNotice message={error} busy={loading} retryAt={retryAt} onRetry={retryable ? () => { if (retryJob.current) void load(...retryJob.current); } : undefined} /> : null;
  const operationControls = <OperationForm lesson={lesson} draft={draft} onDraft={next => { setDraft(next); setError(null); setFieldErrors({}); setPreview(null); }} onOperation={chooseOperation}
    values={valuesText} onValues={value => { setError(null); setFieldErrors({}); setPreview(null); setValuesText(value); customValues.current = value; }}
    edges={edgesText} onEdges={value => { setError(null); setFieldErrors({}); setPreview(null); setEdgesText(value); customEdges.current = value; }}
    definitionMode={definitionMode} onDefinitionMode={chooseDefinition} isDefined={isDefined} position={operationPosition} onPosition={position => chooseOperation(draft.operation ?? 'define', position)}
    errors={fieldErrors} onPreview={previewOperation} onResetDefinition={reset} loading={loading} onRun={run} />;

  return <div className="app-surface min-h-screen text-slate-950 dark:text-slate-50">
    <a className="skip-link" href="#workspace">Skip to Workspace</a>
    <header ref={headerRef} className="app-header sticky top-0 z-30 border-b">
      <div className="header-layout">
        <a href="#workspace" className="app-brand flex items-center gap-3 font-display text-[24px] font-bold tracking-tight sm:text-[28px]">
          <span className="algo-primary flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl sm:h-14 sm:w-14">
            <svg viewBox="0 0 64 64" className="h-9 w-9 sm:h-11 sm:w-11" aria-hidden="true">
              <path d="M31 16L17 46L47 36Z" fill="none" stroke="currentColor" strokeWidth="4.8" strokeLinejoin="round" strokeLinecap="round" />
              <circle cx="31" cy="16" r="6.5" fill="currentColor" />
              <circle cx="17" cy="46" r="6.5" fill="currentColor" />
              <circle cx="47" cy="36" r="6.5" fill="currentColor" />
            </svg>
          </span>AlgoFrame
        </a>
        <StructureNav current={lesson.id} onChoose={chooseLesson} />
        <button type="button" className="play-icon header-theme" onClick={toggleTheme} aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}>
          {dark ? <Sun size={24} /> : <Moon size={24} />}
        </button>
      </div>
    </header>

    <div className="workspace-shell">
    <main ref={workspaceRef} tabIndex={-1} id="workspace" className="workspace-main mx-auto max-w-[1280px] scroll-mt-40 space-y-4 px-4 pt-4 pb-24 sm:px-6">
      <div className="workspace-heading">
        <div key={lesson.id} data-reveal="lesson-heading">
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{lesson.title}</h1>
        </div>
        <div className="workspace-actions" data-reveal="workspace-actions">
          <button ref={operationsTrigger} type="button" className="play-chip" aria-label="Open operations" aria-haspopup="dialog" aria-expanded={activePanel === 'operations'} aria-controls="operations-panel" onClick={() => { setOperationFocus('[aria-label="Operation"]'); setActivePanel('operations'); }}><SlidersHorizontal size={20} aria-hidden="true" />Operations</button>
          <button ref={learningTrigger} type="button" className="play-chip" aria-label="Open learning tools" aria-haspopup="dialog" aria-expanded={activePanel === 'learning'} aria-controls="learning-panel" onClick={() => setActivePanel('learning')}><BookOpen size={20} aria-hidden="true" /><span className="hidden sm:inline">Learning Tools</span><span className="sm:hidden">Learn</span></button>
          <div className="workspace-utilities">
          <div className="workspace-history" role="group" aria-label="Operation history">
            <button type="button" className="play-icon" aria-label="Undo operation" title="Undo" disabled={!history.canUndo || loading || playing || !!prediction} onClick={() => restoreHistory(-1)}><Undo2 size={24} aria-hidden="true" /></button>
            <button type="button" className="play-icon" aria-label="Redo operation" title="Redo" disabled={!history.canRedo || loading || playing || !!prediction} onClick={() => restoreHistory(1)}><Redo2 size={24} aria-hidden="true" /></button>
          </div>
          <button ref={shareTrigger} type="button" className="play-icon" aria-label="Share example" title="Share Example" disabled={!isDefined || loading || playing || !!prediction} onClick={shareExample}><Share2 size={24} aria-hidden="true" /></button>

          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs" role="group" aria-label="Quick scenarios">
        <button ref={helpTrigger} type="button" className="play-icon quick-start-trigger" aria-label="Open quick start" title="Quick Start & Feedback" aria-haspopup="dialog" aria-controls="help-panel" aria-expanded={activePanel === 'help'} onClick={() => setActivePanel('help')}><CircleHelp size={24} aria-hidden="true" />{!guideDismissed && <span className="help-dot" aria-hidden="true" />}</button>
        {experimentsFor(lesson).map(experiment => (
          <button
            key={experiment.id}
            type="button"
            data-quick-experiment={experiment.id}
            disabled={loading}
            title={experiment.description}
            onClick={() => prepare(experiment.params, experiment.description)}
            className="play-chip min-h-8 rounded-full px-3 py-1 text-xs"
          >
            {experiment.title}
          </button>
        ))}
      </div>

      {shared.invalid && <p role="status" className="text-sm text-slate-600 dark:text-slate-300">This example link is invalid. The default example is loaded.</p>}
      {activePanel !== 'operations' && requestNotice}
      {loading && <p role="status" className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300"><span className="h-2 w-2 animate-pulse rounded-full bg-sage-500" />Preparing your next move…</p>}
      {experimentNote && <p className="flex items-center gap-2 text-sm text-sage-800 dark:text-sage-200"><FlaskConical size={16} />{experimentNote}</p>}
      {prediction && <PredictionCard key={executionId} prediction={prediction} onContinue={() => { setPrediction(null); setPlaying(true); }} />}

      {trace && step && <>
        <div className={`grid min-w-0 items-start gap-5 ${showCode ? 'lg:grid-cols-[minmax(0,1fr)_minmax(300px,0.65fr)]' : ''}`}>
          <HoverLift reveal="visualization"><LearningCanvas key={lesson.id} trace={trace} step={step} operationDisplayLabel={traceOperationLabel} preview={preview} onCancelPreview={() => setPreview(null)} onRunPreview={() => { if (preview) void load(preview.params, 'run', null, preview.label, preview.position); }}
            editable={isDefined && complete && !loading && !prediction} onInsert={insertAt} onEdit={editAt} onAction={directAction}
            playback={isDefined ? <PlaybackBar key={executionId} trace={trace} stepIndex={stepIndex} playing={playing} loading={loading}
              locked={!!prediction} frames={frames} onNavigate={navigate} onToggle={togglePlayback} /> : undefined}
            toolbar={<button type="button" data-action="toggle-code" className="play-icon code-toggle" aria-label={showCode ? 'Hide Python' : 'Show Python'}
              title={showCode ? 'Hide Python' : 'Show Python'} aria-expanded={showCode} aria-pressed={showCode} onClick={() => setShowCode(value => !value)}><CodeXml size={24} aria-hidden="true" /></button>} /></HoverLift>
          {showCode && <div className="workspace-sticky min-w-0 lg:sticky" style={{ scrollMarginTop: 'calc(var(--app-header-height, 120px) + 16px)' }}>
            <Suspense fallback={<p role="status">Loading Python…</p>}><PythonCodeBox containerRef={codeRef} filename={trace.python_filename} code={trace.python_code}
              activeLine={step.python_line} isOpen={showCode} onToggleOpen={() => setShowCode(value => !value)} sidePanel /></Suspense>
          </div>}
        </div>

      </>}


    </main>
    </div>
    <WorkspacePanel id="help-panel" title="Quick Start & Feedback" open={activePanel === 'help'} onClose={() => setActivePanel(null)} trigger={helpTrigger} initialFocus="[data-guide-step]">
      <LaunchHelp onDone={() => { writePreference('quickStartDismissed', 'true'); setGuideDismissed(true); setActivePanel(null); }} />
    </WorkspacePanel>
    <WorkspacePanel id="share-panel" title="Share Example" open={activePanel === 'share'} onClose={() => setActivePanel(null)} trigger={shareTrigger} initialFocus="[aria-label='Example link']">
      <div className="space-y-4">
        {shareLink && <><label className="grid gap-2 text-sm">Example Link<input aria-label="Example link" readOnly className="play-input w-full" value={shareLink} onFocus={event => event.currentTarget.select()} /></label>
        <button type="button" className="algo-primary inline-flex min-h-11 items-center gap-2 rounded-xl px-4" onClick={() => void copyShareLink()}><Copy size={20} aria-hidden="true" />Copy Link</button></>}
        {shareMessage && <p role="status" className="text-sm">{shareMessage}</p>}
      </div>
    </WorkspacePanel>
    <WorkspacePanel id="operations-panel" title="Operations" open={activePanel === 'operations'} onClose={() => setActivePanel(null)} trigger={operationsTrigger} initialFocus={operationFocus}>
      {requestNotice}
      <div className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <button type="button" data-action="start-empty" disabled={loading} className="play-chip" onClick={() => prepare({ ...lesson.defaults, operation: 'define' })}>Start Empty</button>
          </div>
          {isDefined ? <div className="mt-4">{operationControls}</div> : <details data-panel="custom-setup" className="mt-4">
            <summary className="min-h-8 cursor-pointer content-center text-sm font-medium">Custom Setup</summary>
            <div className="mt-4">{operationControls}</div>
          </details>}
      </div>
    </WorkspacePanel>
    <WorkspacePanel id="learning-panel" title="Learning Tools" open={activePanel === 'learning'} onClose={() => setActivePanel(null)} trigger={learningTrigger} initialFocus='[data-mode][aria-pressed="true"]'>
      <HoverLift><section data-panel="learning-tools" aria-labelledby="learning-panel-title" className="space-y-5">
        <p className="text-sm text-slate-600 dark:text-slate-300">{lesson.description}</p>
        <div className="mt-5 space-y-6">
          <section aria-label="Learning mode" className="space-y-3">
            <h3 className="font-display text-base font-semibold">Learning Mode</h3>
            <div className="flex flex-wrap gap-2">
              {modes.map(item => <button type="button" key={item.id} data-mode={item.id} aria-pressed={mode === item.id}
                onClick={() => changeMode(item.id)} className={`play-chip ${mode === item.id ? 'algo-selected' : ''}`}>
                <item.icon size={15} />{item.label}
              </button>)}
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300">{modes.find(item => item.id === mode)!.description}</p>
          </section>

          <section aria-label="Playback options" className="flex flex-wrap items-end gap-4">
            <div className="space-y-2">
              <h3 className="text-sm font-medium">Step Detail</h3>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Step detail">
                {(['concepts', 'lines'] as const).map(detail => <button key={detail} type="button" data-playback={detail}
                  disabled={!!prediction || loading} aria-pressed={stepMode === detail} className={`play-chip ${stepMode === detail ? 'algo-selected' : ''}`} onClick={() => setStepMode(detail)}>
                  {detail === 'concepts' ? 'Key Steps' : 'Python Lines'}
                </button>)}
              </div>
            </div>
            <label className="grid gap-2 text-sm font-medium">Speed
              <Dropdown label="Playback Speed" icon={<Gauge size={18} />} className="w-36" value={String(speed)} onChange={value => setSpeed(Number(value) as 0.5 | 1 | 2)}
                options={[{ value: '0.5', label: '0.5×' }, { value: '1', label: '1×' }, { value: '2', label: '2×' }]} />
            </label>
          </section>

          {trace && <details data-panel="complexity" className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
            <summary className="min-h-8 cursor-pointer content-center text-sm font-semibold">Complexity</summary>
            <div className="mt-4"><ComplexityPanel trace={trace} /></div>
          </details>}

          <section aria-label="Experiments" className="space-y-3">
            <h3 className="flex items-center gap-2 font-display text-base font-semibold"><FlaskConical size={18} />Experiments</h3>
            <p className="text-sm text-slate-600 dark:text-slate-300">Each experiment replaces the current example.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {experimentsFor(lesson).map(experiment => <HoverLift key={experiment.id} disabled={loading} reveal="experiment"><button type="button" data-experiment={experiment.id} disabled={loading}
                className="play-panel experiment-card group flex h-full w-full items-center gap-3 p-4 text-left"
                onClick={() => prepare(experiment.params, experiment.description)}>
                <Sparkles size={18} className="shrink-0 text-sage-700 dark:text-sage-300" />
                <span className="min-w-0 flex-1"><strong className="block text-sm">{experiment.title}</strong>
                  <span className="mt-1 block text-sm leading-relaxed text-slate-600 dark:text-slate-300">{experiment.description}</span>
                </span><ArrowRight size={16} className="card-arrow shrink-0 text-slate-400" />
              </button></HoverLift>)}
            </div>
          </section>
          <button type="button" data-action="open-comparison" aria-expanded={showComparison} onClick={() => setShowComparison(value => !value)} className="play-chip">
            <ArrowRightLeft size={16} />{showComparison ? 'Close Comparison' : 'Compare Array vs Linked List'}
          </button>
          {showComparison && <HoverLift reveal="comparison"><Suspense fallback={<p role="status">Loading Comparison…</p>}><ComparisonLab /></Suspense></HoverLift>}
        </div>
      </section></HoverLift>
    </WorkspacePanel>
    <GitHubLink />
  </div>;
}
