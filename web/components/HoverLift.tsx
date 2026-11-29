import type { ReactNode } from 'react';

/** A stable hover boundary keeps the moving surface from flickering at its edges. */
export function HoverLift({ children, className = '', disabled = false }: { children: ReactNode; className?: string; disabled?: boolean }) {
  return <div className={`hover-lift min-w-0 ${className}`} data-disabled={disabled || undefined}>
    <div className="hover-lift-surface">{children}</div>
  </div>;
}
