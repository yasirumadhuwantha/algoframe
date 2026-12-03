import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRightLeft, Braces, GitBranch, Hash, Layers, Link2, Menu, Network, RotateCw, X } from 'lucide-react';
import { LESSONS, type Lesson } from '../data/curriculum';

const icons = [Braces, Link2, ArrowRightLeft, Layers, RotateCw, GitBranch, Hash, Network];
const desktopQuery = '(min-width:1100px)';

export function StructureNav({ current, onChoose }: { current: string; onChoose: (lesson: Lesson) => void }) {
  const [narrow, setNarrow] = useState(() => !window.matchMedia(desktopQuery).matches);
  const [open, setOpen] = useState(false);
  const navigation = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => {
    dialog.current?.close();
    setOpen(false);
    toggle.current?.focus();
  };
  useEffect(() => {
    const media = window.matchMedia(desktopQuery);
    let frame = 0;
    const resize = () => {
      const hadFocus = navigation.current?.contains(document.activeElement) || dialog.current?.contains(document.activeElement);
      setNarrow(!media.matches);
      setOpen(false);
      cancelAnimationFrame(frame);
      if (hadFocus) frame = requestAnimationFrame(() => {
        if (media.matches) navigation.current?.querySelector<HTMLButtonElement>('[aria-current]')?.focus();
        else toggle.current?.focus();
      });
    };
    media.addEventListener('change', resize);
    return () => { media.removeEventListener('change', resize); cancelAnimationFrame(frame); };
  }, []);
  useEffect(() => {
    const popup = dialog.current;
    if (!open || !narrow || !popup) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (!popup.open) popup.showModal();
    const frame = requestAnimationFrame(() => {
      const selected = popup.querySelector<HTMLButtonElement>('[data-lesson][aria-current]');
      selected?.focus();
      selected?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    });
    return () => {
      cancelAnimationFrame(frame);
      if (popup.open) popup.close();
      document.body.style.overflow = previousOverflow;
    };
  }, [open, narrow]);
  const buttons = LESSONS.map((lesson, index) => {
    const Icon = icons[index];
    return <button key={lesson.id} type="button" data-lesson={lesson.id} aria-label={lesson.title}
      aria-current={current === lesson.id ? 'page' : undefined} title={lesson.title}
      className="structure-link" onClick={() => { onChoose(lesson); if (open) close(); }}
      onKeyDown={event => {
        const offsets: Record<string, number> = { ArrowRight: (index + 1) % LESSONS.length, ArrowLeft: (index - 1 + LESSONS.length) % LESSONS.length, Home: 0, End: LESSONS.length - 1 };
        if (narrow) { offsets.ArrowDown = (index + 1) % LESSONS.length; offsets.ArrowUp = (index - 1 + LESSONS.length) % LESSONS.length; }
        if (event.key in offsets) {
          event.preventDefault(); event.stopPropagation();
          const destination = event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[data-lesson]')[offsets[event.key]];
          destination?.focus();
          destination?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
        }
      }}>
      <Icon size={28} aria-hidden="true" /><span>{lesson.title}</span>
    </button>;
  });
  return <nav ref={navigation} aria-label="Data Structures" className="structure-header">
    {narrow ? <>
      <button ref={toggle} type="button" className="play-icon navigation-toggle" aria-label="Open navigation"
        aria-expanded={open} aria-controls="mobile-navigation" aria-haspopup="dialog" onClick={() => setOpen(true)}><Menu size={24} aria-hidden="true" /></button>
      {createPortal(<dialog ref={dialog} id="mobile-navigation" className="navigation-dialog" aria-labelledby="mobile-navigation-title"
        onCancel={event => { event.preventDefault(); close(); }}
        onClose={event => { if (!event.currentTarget.open) setOpen(false); }}
        onClick={event => { if (event.target === event.currentTarget) close(); }}>
        <div className="navigation-window-header">
          <h2 id="mobile-navigation-title"><span className="navigation-mark"><Braces size={24} aria-hidden="true" /></span>Data Structures</h2>
          <button type="button" className="play-icon" aria-label="Close navigation" onClick={close}><X size={24} aria-hidden="true" /></button>
        </div>
        <div id="structure-lessons" className="navigation-grid">{buttons}</div>
      </dialog>, document.body)}
    </> : <div id="structure-lessons" className="structure-lessons">{buttons}</div>}
  </nav>;
}
