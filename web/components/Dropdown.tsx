import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

interface Option { value: string; label: string; disabled?: boolean }
interface Props { label: string; value: string; options: Option[]; onChange: (value: string) => void; className?: string }

/** Select-only combobox: focus stays on the trigger while the list is open. */
export function Dropdown({ label, value, options, onChange, className = '' }: Props) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const search = useRef({ text: '', time: 0 });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [position, setPosition] = useState({ left: 0, top: 0, width: 0, maxHeight: 320 });
  const selected = options.find(option => option.value === value);
  const show = () => { setActive(Math.max(0, options.findIndex(option => option.value === value))); setOpen(true); };
  const choose = (index: number) => {
    const option = options[index];
    if (!option || option.disabled) return;
    onChange(option.value); setOpen(false); trigger.current?.focus({ preventScroll: true });
  };
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const rect = trigger.current!.getBoundingClientRect();
      const below = innerHeight - rect.bottom - 16;
      const above = rect.top - 16;
      const flip = below < Math.min(280, options.length * 44 + 12) && above > below;
      const maxHeight = Math.min(320, Math.max(88, flip ? above : below));
      const height = Math.min(maxHeight, options.length * 44 + 12);
      const width = Math.min(Math.max(rect.width, 200), innerWidth - 24);
      setPosition({ left: Math.max(12, Math.min(rect.left, innerWidth - width - 12)), top: flip ? rect.top - height - 6 : rect.bottom + 6, width, maxHeight });
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); };
  }, [open, options.length]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) => {
      if (!trigger.current?.contains(event.target as Node) && !menu.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('click', outside);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('click', outside); };
  }, [open]);
  useEffect(() => { if (open) menu.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' }); }, [active, open]);
  const move = (direction: number) => {
    for (let offset = 1; offset <= options.length; offset++) {
      const index = (active + direction * offset + options.length) % options.length;
      if (!options[index].disabled) { setActive(index); return; }
    }
  };
  return <>
    <button ref={trigger} type="button" role="combobox" aria-label={label} aria-haspopup="listbox" aria-expanded={open}
      aria-controls={open ? id : undefined} aria-activedescendant={open ? `${id}-${active}` : undefined}
      className={`modern-select ${className}`} onClick={() => open ? setOpen(false) : show()}
      onBlur={event => { if (!menu.current?.contains(event.relatedTarget as Node)) setOpen(false); }}
      onKeyDown={event => {
        if (['ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter', ' '].includes(event.key)) {
          event.preventDefault(); event.stopPropagation();
          if (!open) { show(); return; }
          if (event.key === 'Enter' || event.key === ' ') choose(active);
          else if (event.key === 'Home') setActive(options.findIndex(option => !option.disabled));
          else if (event.key === 'End') setActive(options.reduce((last, option, index) => option.disabled ? last : index, 0));
          else move(event.key === 'ArrowDown' ? 1 : -1);
        } else if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setOpen(false); }
        else if (event.key === 'Tab') setOpen(false);
        else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
          event.stopPropagation();
          const now = Date.now();
          search.current = { text: (now - search.current.time > 650 ? '' : search.current.text) + event.key.toLowerCase(), time: now };
          if (!open) show();
          const match = options.findIndex(option => !option.disabled && option.label.toLowerCase().startsWith(search.current.text));
          if (match >= 0) setActive(match);
        }
      }}>
      <span className="truncate">{selected?.label ?? 'Choose'}</span><ChevronDown aria-hidden="true" size={16} className={`shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
    </button>
    {open && createPortal(<div ref={menu} id={id} role="listbox" aria-label={label} className="modern-menu" style={position}>
      {options.map((option, index) => <div key={option.value} id={`${id}-${index}`} role="option" aria-selected={option.value === value}
        aria-disabled={!!option.disabled} data-value={option.value} data-index={index}
        className={`modern-option ${active === index ? 'is-active' : ''}`} onMouseDown={event => event.preventDefault()}
        onPointerMove={() => { if (!option.disabled) setActive(index); }} onClick={() => choose(index)}>
        <span>{option.label}</span>{option.value === value && <Check size={16} aria-hidden="true" />}
      </div>)}
    </div>, document.body)}
  </>;
}
