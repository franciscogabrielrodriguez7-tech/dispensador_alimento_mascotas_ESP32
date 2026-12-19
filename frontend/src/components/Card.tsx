import type { ReactNode } from 'react';
import { CoatSpotAccent } from './CoatSpotAccent';

export interface CardProps {
  title?: string;
  subtitle?: string;
  action?: ReactNode;
  subtle?: boolean;
  decorated?: boolean;
  spotPosition?: 'top-right' | 'bottom-left';
  className?: string;
  children: ReactNode;
}

export function Card({
  title,
  subtitle,
  action,
  subtle = false,
  decorated = false,
  spotPosition = 'top-right',
  className = '',
  children,
}: CardProps) {
  return (
    <section
      className={['card', subtle ? 'card--subtle' : '', className]
        .filter(Boolean)
        .join(' ')}
    >
      {decorated && <CoatSpotAccent position={spotPosition} />}
      <div className="card-content">
        {(title || subtitle || action) && (
          <header className="card-header">
            <div>
              {title && <h2 className="card-title">{title}</h2>}
              {subtitle && <p className="card-subtitle">{subtitle}</p>}
            </div>
            {action}
          </header>
        )}
        {children}
      </div>
    </section>
  );
}
