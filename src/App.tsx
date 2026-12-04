import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Dropdown } from '../web/components/Dropdown';
import { StructureNav } from '../web/components/StructureNav';
import { WorkspacePanel } from '../web/components/WorkspacePanel';
import { HoverLift } from '../web/components/HoverLift';
import { useContentReveal } from '../web/hooks/useContentReveal';
import { GitHubLink } from '../web/components/GitHubLink';
import { Asterisk, ArrowRight, BookOpen, Brain, Gauge, SlidersHorizontal, SquareCode, FlaskConical, Moon, MousePointerClick, Sparkles, Sun, ArrowRightLeft } from 'lucide-react';
import { PythonCodeBox } from '../web/components/PythonCodeBox';
import { LearningCanvas } from '../web/components/LearningCanvas';
import { ComplexityPanel } from '../web/components/ComplexityPanel';
import { OperationForm } from '../web/components/OperationForm';
import { PlaybackBar } from '../web/components/PlaybackBar';
import { PredictionCard } from '../web/components/PredictionCard';
import { ComparisonLab } from '../web/components/ComparisonLab';
import { LESSONS } from '../web/data/curriculum';
import { readPreference, writePreference } from '../web/data/preferences';
import type { Lesson } from '../web/data/curriculum';
import { conceptFrames, describeStep, exampleParams, experimentsFor, makePrediction, nextOperation } from '../web/data/playground';
import type { ExperienceMode, Prediction, StepMode } from '../web/data/playground';
import type { SimulationParams, SimulationTrace } from '../web/types/traceTypes';

export default function App() {
  const workspaceRef = useRef<HTMLElement | null>(null);
  useContentReveal(workspaceRef);
  const [lesson, setLesson] = useState<Lesson>(() => {
    const saved = readPreference('lesson');
    return LESSONS.find(item => item.id === saved) ?? LESSONS[0];
  });
  const initialLesson = useRef(lesson);
  const [draft, setDraft] = useState(lesson.defaults);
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
  const [activePanel, setActivePanel] = useState<'operations' | 'learning' | null>(null);
  const [operationFocus, setOperationFocus] = useState('[aria-label="Operation"]');
  const operationsTrigger = useRef<HTMLButtonElement | null>(null);
  const learningTrigger = useRef<HTMLButtonElement | null>(null);
  const [mode, setMode] = useState<ExperienceMode>('learn');
  const modeRef = useRef(mode); modeRef.current = mode;
  const [stepMode, setStepMode] = useState<StepMode>('concepts');
  const [prediction, setPrediction] = useState<Prediction | null>(null);
  const [dark, setDark] = useState(() => readPreference('theme') === 'dark');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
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
  const load = useCallback(async (params: SimulationParams, intent: 'preview' | 'setup' | 'run' = 'run', panelToClose: 'operations' | 'learning' | null = null) => {
    controller.current?.abort();
    const request = new AbortController(); controller.current = request;
    setLoading(true); setError(null); setPlaying(false); setPrediction(null);
    try {
      const response = await fetch('/api/simulate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(params), signal: request.signal });
      const data = await response.json() as SimulationTrace & { error?: string };
      if (!response.ok) throw new Error(data.error || 'Unable to run this operation');
      if (!data.analysis || data.metadata?.operation !== params.operation || !data.steps?.length) throw new Error('Restart npm run dev to load the updated Python learning API.');
      if (request.signal.aborted) return false;
      if (panelToClose) setActivePanel(current => current === panelToClose ? null : current);
      setTrace(data); setExecutionId(value => value + 1);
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
    } catch (e) { if (!request.signal.aborted) setError(e instanceof Error ? e.message : 'Unable to load the operation'); return false; }
    finally { if (!request.signal.aborted) setLoading(false); }
  }, []);
  useEffect(() => { void load(exampleParams(initialLesson.current), 'setup'); return () => controller.current?.abort(); }, [load]);
  useEffect(() => {
    if (!playing || !trace || prediction) return;
    if (stepIndex >= trace.steps.length) { setPlaying(false); return; }
    const timer = window.setTimeout(() => setStepIndex(frames.find(index => index > stepIndex) ?? trace.steps.length), Math.round(900 / speed));
    return () => window.clearTimeout(timer);
  }, [playing, trace, speed, frames, stepIndex, prediction]);
  const navigate = (next: number) => {
    if (prediction || loading || !trace) return;
    setPlaying(false); setStepIndex(Math.max(1, Math.min(trace.steps.length, next)));
  };
  const togglePlayback = () => {
    if (prediction || loading || !trace) return;
    if (stepIndex === trace.steps.length) setStepIndex(1);
    setPlaying(value => !value);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select, button, summary, [contenteditable="true"]')) return;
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
    setActivePanel(null); window.scrollTo({ top: 0, behavior: 'instant' });
    setLesson(next); setDraft(next.defaults); setDefinitionMode('empty'); setIsDefined(false);
    setValuesText(''); setEdgesText(''); setTrace(null); setPrediction(null); setExperimentNote('');
    customValues.current = next.exampleValues.join(', ');
    customEdges.current = next.id === 'graph' ? '0-1, 0-2, 1-3, 2-4' : '';
    void load(exampleParams(next), 'setup');
  };
  const chooseDefinition = (next: 'empty' | 'custom') => {
    setDefinitionMode(next); setValuesText(next === 'empty' ? '' : customValues.current); setEdgesText(next === 'empty' ? '' : customEdges.current);
  };
  const chooseOperation = (operation: string) => {
    if (!isDefined && operation !== 'define') return;
    setPlaying(false); setPrediction(null); if (trace && isDefined) setStepIndex(trace.steps.length);
    setDraft(value => ({ ...value, operation }));
    if (operation === 'define') chooseDefinition(definitionMode);
  };
  const prepare = (params: SimulationParams, note = '') => {
    setDraft({ ...params, operation: params.operation === 'define' ? nextOperation(params.structure) : params.operation });
    setDefinitionMode('custom'); setValuesText(params.values.join(', '));
    setEdgesText(params.edges?.map(([u, v]) => `${u}-${v}`).join(', ') ?? ''); setExperimentNote(note);
    void load(params, params.operation === 'define' ? 'setup' : 'run', activePanel);
  };
  const parseInputs = (): SimulationParams | null => {
    const empty = draft.operation === 'define' && definitionMode === 'empty';
    const tokens = empty || !valuesText.trim() ? [] : valuesText.split(',').map(value => value.trim());
    if (tokens.some(value => !/^-?\d+$/.test(value))) { setError('Enter comma-separated integers, or leave the values empty.'); return null; }
    const edges: number[][] = [];
    if (lesson.id === 'graph' && !empty && edgesText.trim()) {
      for (const item of edgesText.split(',')) {
        const match = item.match(/^\s*(-?\d+)\s*-\s*(-?\d+)\s*$/);
        if (!match) { setError('Use edges such as 0-1, 0-2. Each edge needs two integer vertices.'); return null; }
        edges.push([Number(match[1]), Number(match[2])]);
      }
    }
    return { ...draft, values: tokens.map(Number), edges };
  };
  const run = () => { const params = parseInputs(); if (params) { setExperimentNote(''); void load(params, 'run', 'operations'); } };
  const directAction = (operation: string, patch: Partial<SimulationParams> = {}) => {
    const params = parseInputs(); if (!params || !isDefined || loading) return;
    const next = { ...params, ...patch, operation };
    setDraft(next); setExperimentNote(''); void load(next);
  };
  const insertAt = (index: number) => {
    chooseOperation('insert'); setDraft(value => ({ ...value, operation: 'insert', insertIndex: index }));
    setOperationFocus('[aria-label="Value"]');
    setActivePanel('operations');
  };
  const editAt = (index: number, value: number) => {
    const params = parseInputs(); if (!params || !Number.isInteger(value) || Math.abs(value) > 1000000) return;
    const values = [...params.values]; values[index] = value;
    prepare({ ...params, operation: 'define', values }, 'Value updated. Try an operation on your edited array.');
  };
  const changeMode = (next: ExperienceMode) => { setMode(next); setPrediction(null); setPlaying(false); if (next === 'explore' && trace && isDefined) setStepIndex(trace.steps.length); };
  const reset = () => {
    setIsDefined(false); setDefinitionMode('empty'); setValuesText(''); setEdgesText(''); setDraft(lesson.defaults); setPrediction(null); setExperimentNote('');
    void load(lesson.defaults, 'preview');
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
  const operationControls = <OperationForm lesson={lesson} draft={draft} onDraft={setDraft} onOperation={chooseOperation}
    values={valuesText} onValues={value => { setValuesText(value); customValues.current = value; }}
    edges={edgesText} onEdges={value => { setEdgesText(value); customEdges.current = value; }}
    definitionMode={definitionMode} onDefinitionMode={chooseDefinition} isDefined={isDefined}
    onResetDefinition={reset} loading={loading} onRun={run} />;

  return <div className="app-surface min-h-screen text-slate-950 dark:text-slate-50">
    <header ref={headerRef} className="app-header sticky top-0 z-30 border-b">
      <div className="header-layout">
        <a href="#workspace" className="app-brand flex items-center gap-3 font-display text-[24px] font-bold tracking-tight sm:text-[28px]">
          <span className="algo-primary flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl sm:h-14 sm:w-14"><Asterisk size={32} /></span>AlgoFrame
        </a>
        <StructureNav current={lesson.id} onChoose={chooseLesson} />
        <button type="button" className="play-icon header-theme" onClick={toggleTheme} aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}>
          {dark ? <Sun size={24} /> : <Moon size={24} />}
        </button>
      </div>
      {isDefined && <PlaybackBar key={executionId} trace={trace} stepIndex={stepIndex} playing={playing} loading={loading}
        locked={!!prediction} frames={frames} onNavigate={navigate} onToggle={togglePlayback} />}
    </header>

    <div className="workspace-shell">
    <main ref={workspaceRef} id="workspace" className="workspace-main mx-auto max-w-[1280px] scroll-mt-40 space-y-4 px-4 pt-4 pb-24 sm:px-6">
      <div className="workspace-heading">
        <div key={lesson.id} data-reveal="lesson-heading">
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{lesson.title}</h1>
        </div>
        <div className="workspace-actions" data-reveal="workspace-actions">
          <button ref={operationsTrigger} type="button" className="play-chip" aria-label="Open operations" aria-haspopup="dialog" aria-expanded={activePanel === 'operations'} aria-controls="operations-panel" onClick={() => { setOperationFocus('[aria-label="Operation"]'); setActivePanel('operations'); }}><SlidersHorizontal size={20} aria-hidden="true" />Operations</button>
          <button ref={learningTrigger} type="button" className="play-chip" aria-label="Open learning tools" aria-haspopup="dialog" aria-expanded={activePanel === 'learning'} aria-controls="learning-panel" onClick={() => setActivePanel('learning')}><BookOpen size={20} aria-hidden="true" /><span className="hidden sm:inline">Learning Tools</span><span className="sm:hidden">Learn</span></button>
        </div>
      </div>



      {error && activePanel !== 'operations' && <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200">{error}</div>}
      {loading && <p role="status" className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300"><span className="h-2 w-2 animate-pulse rounded-full bg-sage-500" />Preparing your next move…</p>}
      {experimentNote && <p className="flex items-center gap-2 text-sm text-sage-800 dark:text-sage-200"><FlaskConical size={16} />{experimentNote}</p>}
      {prediction && <PredictionCard key={executionId} prediction={prediction} onContinue={() => { setPrediction(null); setPlaying(true); }} />}

      {trace && step && <>
        <div className={`grid min-w-0 items-start gap-5 ${showCode ? 'lg:grid-cols-[minmax(0,1fr)_minmax(300px,0.65fr)]' : ''}`}>
          <HoverLift reveal="visualization"><LearningCanvas key={lesson.id} trace={trace} step={step} narration={describeStep(trace, stepIndex)}
            editable={isDefined && complete && !loading && !prediction} onInsert={insertAt} onEdit={editAt} onAction={directAction}
            toolbar={<button type="button" data-action="toggle-code" className="play-icon code-toggle" aria-label={showCode ? 'Hide Python' : 'Show Python'}
              title={showCode ? 'Hide Python' : 'Show Python'} aria-expanded={showCode} aria-pressed={showCode} onClick={() => setShowCode(value => !value)}><SquareCode size={24} aria-hidden="true" /></button>} /></HoverLift>
          {showCode && <div className="workspace-sticky min-w-0 lg:sticky">
            <PythonCodeBox containerRef={codeRef} filename={trace.python_filename} code={trace.python_code}
              activeLine={step.python_line} isOpen={showCode} onToggleOpen={() => setShowCode(value => !value)} sidePanel />
          </div>}
        </div>

      </>}


    </main>
    </div>
    <WorkspacePanel id="operations-panel" title="Operations" open={activePanel === 'operations'} onClose={() => setActivePanel(null)} trigger={operationsTrigger} initialFocus={operationFocus}>
      {error && <div role="alert" className="mb-4 rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200">{error}</div>}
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
          {showComparison && <HoverLift reveal="comparison"><ComparisonLab /></HoverLift>}
        </div>
      </section></HoverLift>
    </WorkspacePanel>
    <GitHubLink />
  </div>;
}
