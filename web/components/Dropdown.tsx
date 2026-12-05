import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';

interface Option { value: string; label: string; disabled?: boolean }
interface Props { label: string; value: string; options: Option[]; onChange: (value: string) => void; className?: string; icon?: ReactNode; invalid?: boolean; describedBy?: string }

/** Select-only combobox: focus stays on the trigger while the list is open. */
export function Dropdown({ label, value, options, onChange, className = '', icon, invalid, describedBy }: Props) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const search = useRef({ text: '', time: 0 });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [position, setPosition] = useState({ left: 0, top: 0, width: 0, maxHeight: 360, side: 'bottom' });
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
      const width = Math.min(Math.max(rect.width, 240), innerWidth - 24);
      if (menu.current) menu.current.style.width = `${width}px`;
      const needed = (menu.current?.scrollHeight ?? options.length * 48 + 16) + 2;
      const below = Math.max(0, innerHeight - rect.bottom - 20);
      const above = Math.max(0, rect.top - 20);
      const flip = below < Math.min(360, needed) && above > below;
      const maxHeight = Math.min(360, flip ? above : below);
      const height = Math.min(maxHeight, needed);
      const top = flip ? rect.top - height - 8 : rect.bottom + 8;
      setPosition({ left: Math.max(12, Math.min(rect.left, innerWidth - width - 12)), top: Math.max(12, Math.min(top, innerHeight - height - 12)), width, maxHeight, side: flip ? 'top' : 'bottom' });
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
      aria-invalid={invalid || undefined} aria-describedby={describedBy}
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
      {icon && <span className="modern-select-glyph" aria-hidden="true">{icon}</span>}
      <span className="modern-select-value">{selected?.label ?? 'Choose'}</span><span className="modern-select-arrow"><ChevronDown aria-hidden="true" size={20} className={open ? 'rotate-180' : ''} /></span>
    </button>
    {open && createPortal(<div ref={menu} id={id} role="listbox" aria-label={label} className="modern-menu" data-side={position.side} style={{left: position.left, top: position.top, width: position.width, maxHeight: position.maxHeight}}>
      {options.map((option, index) => <div key={option.value} id={`${id}-${index}`} role="option" aria-selected={option.value === value}
        aria-disabled={!!option.disabled} data-value={option.value} data-index={index}
        className={`modern-option ${active === index ? 'is-active' : ''}`} onMouseDown={event => event.preventDefault()}
        onPointerMove={() => { if (!option.disabled) setActive(index); }} onClick={() => choose(index)}>
        <span>{option.label}</span><span className="modern-option-check" aria-hidden="true">{option.value === value && <Check size={16} />}</span>
      </div>)}
    </div>, trigger.current?.closest('dialog') ?? document.body)}
  </>;
}
