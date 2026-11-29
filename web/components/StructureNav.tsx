import { ArrowRightLeft, Braces, GitBranch, Hash, Layers, Link2, Network, PanelLeftClose, PanelLeftOpen, RotateCw } from 'lucide-react';
import { LESSONS, type Lesson } from '../data/curriculum';

const icons = [Braces, Link2, ArrowRightLeft, Layers, RotateCw, GitBranch, Hash, Network];

export function StructureNav({ current, onChoose, collapsed, onToggle }: { current: string; onChoose: (lesson: Lesson) => void; collapsed: boolean; onToggle: () => void }) {
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;
  const toggleLabel = collapsed ? 'Expand navigation' : 'Collapse navigation';
  return <nav aria-label="Data Structures" className="structure-rail" data-collapsed={collapsed}>
    <button type="button" className="play-icon structure-toggle self-end" aria-label={toggleLabel} title={toggleLabel}
      aria-expanded={!collapsed} aria-controls="structure-lessons" onClick={onToggle}><ToggleIcon size={24} aria-hidden="true" /></button>
    <div id="structure-lessons" className="structure-lessons">
    {LESSONS.map((lesson, index) => {
      const Icon = icons[index];
      return <button key={lesson.id} type="button" data-lesson={lesson.id} aria-label={lesson.title}
        aria-current={current === lesson.id ? 'page' : undefined} title={lesson.title}
        className="structure-link" onClick={() => onChoose(lesson)}
        onKeyDown={event => {
          const offsets: Record<string, number> = { ArrowDown: (index + 1) % LESSONS.length, ArrowUp: (index - 1 + LESSONS.length) % LESSONS.length, Home: 0, End: LESSONS.length - 1 };
          if (event.key in offsets) { event.preventDefault(); event.stopPropagation(); event.currentTarget.parentElement?.querySelectorAll('button')[offsets[event.key]]?.focus(); }
        }}>
        <Icon size={28} aria-hidden="true" /><span>{lesson.title}</span>
      </button>;
    })}
    </div>
  </nav>;
}
