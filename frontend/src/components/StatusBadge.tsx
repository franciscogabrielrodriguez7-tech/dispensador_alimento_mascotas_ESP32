import type { ReactNode } from 'react';

export type SemanticTone =
  | 'success'
  | 'warning'
  | 'error'
  | 'info'
  | 'running'
  | 'unknown';

export interface StatusBadgeProps {
  tone: SemanticTone;
  children: ReactNode;
  ariaLabel?: string;
}

/**
 * Semantic status pill with theme-invariant colors (WCAG 2.2 AA).
 */
export function StatusBadge({ tone, children, ariaLabel }: StatusBadgeProps) {
  return (
    <span
      className={`status-badge status-badge--${tone}`}
      aria-label={ariaLabel}
    >
      <span className="status-badge__dot" aria-hidden="true" />
      <span>{children}</span>
    </span>
  );
}
