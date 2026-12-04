import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface Props {
  id: string; title: string; open: boolean; onClose: () => void; children: ReactNode;
  trigger: RefObject<HTMLButtonElement | null>; initialFocus: string;
}

/** The dialog itself stays untransformed so fixed dropdowns use viewport coordinates. */
export function WorkspacePanel({ id, title, open, onClose, children, trigger, initialFocus }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const popup = dialog.current;
    if (!open || !popup) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    popup.showModal();
    const frame = requestAnimationFrame(() => popup.querySelector<HTMLElement>(initialFocus)?.focus({ preventScroll: true }));
    return () => {
      cancelAnimationFrame(frame);
      if (popup.open) popup.close();
      document.body.style.overflow = previousOverflow;
      trigger.current?.focus({ preventScroll: true });
    };
  }, [open, trigger, initialFocus]);
  return createPortal(<dialog ref={dialog} id={id} className="workspace-dialog" aria-labelledby={`${id}-title`}
    onCancel={event => { event.preventDefault(); onClose(); }}
    onClose={event => { if (open && !event.currentTarget.open) onClose(); }} onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="workspace-panel-surface">
      <div className="workspace-panel-header">
        <h2 id={`${id}-title`}>{title}</h2>
        <button type="button" className="play-icon" aria-label={`Close ${title.toLowerCase()}`} onClick={onClose}><X size={24} aria-hidden="true" /></button>
      </div>
      <div className="workspace-panel-content">{children}</div>
    </div>
  </dialog>, document.body);
}
