import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Info,
  Loader2,
} from 'lucide-react';
import type { ReactNode } from 'react';
import type { SemanticTone } from './StatusBadge';

export interface AlertBannerProps {
  tone: SemanticTone;
  title?: string;
  children: ReactNode;
  action?: ReactNode;
  role?: 'alert' | 'status';
}

const ICONS = {
  success: CheckCircle2,
  warning: AlertTriangle,
  error: AlertCircle,
  info: Info,
  running: Loader2,
  unknown: HelpCircle,
};

export function AlertBanner({
  tone,
  title,
  children,
  action,
  role = tone === 'error' || tone === 'warning' ? 'alert' : 'status',
}: AlertBannerProps) {
  const Icon = ICONS[tone];
  return (
    <div className={`alert-banner alert-banner--${tone}`} role={role}>
      <Icon size={20} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
      <div style={{ flex: 1 }}>
        {title && (
          <strong style={{ display: 'block', marginBottom: '0.15rem' }}>
            {title}
          </strong>
        )}
        <div>{children}</div>
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}
