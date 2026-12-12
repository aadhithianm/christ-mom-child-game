import type { ReactNode } from 'react';
import './ui.css';

export type StatePanelState = 'loading' | 'empty' | 'error' | 'success' | 'disabled';

export interface StatePanelProps {
  state: StatePanelState;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}

const STATE_LABELS: Record<StatePanelState, string> = {
  loading: 'Loading',
  empty: 'Empty',
  error: 'Error',
  success: 'Complete',
  disabled: 'Unavailable',
};

function StateIcon({ state }: { state: StatePanelState }) {
  switch (state) {
    case 'loading':
      return (
        <svg
          aria-hidden="true"
          className="cc-state-panel__icon cc-state-panel__icon--spin"
          fill="none"
          focusable="false"
          viewBox="0 0 24 24"
        >
          <circle
            cx="12"
            cy="12"
            r="8.5"
            stroke="currentColor"
            strokeOpacity="0.28"
            strokeWidth="2.2"
          />
          <path
            d="M12 3.5a8.5 8.5 0 0 1 8.5 8.5"
            stroke="currentColor"
            strokeLinecap="round"
            strokeWidth="2.2"
          />
        </svg>
      );
    case 'empty':
      return (
        <svg
          aria-hidden="true"
          className="cc-state-panel__icon"
          fill="none"
          focusable="false"
          viewBox="0 0 24 24"
        >
          <rect height="14" rx="2" stroke="currentColor" strokeWidth="1.7" width="18" x="3" y="5" />
          <path
            d="m4 7 8 6 8-6"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.7"
          />
        </svg>
      );
    case 'error':
      return (
        <svg
          aria-hidden="true"
          className="cc-state-panel__icon"
          fill="none"
          focusable="false"
          viewBox="0 0 24 24"
        >
          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.7" />
          <path d="M12 8v5M12 16v.5" stroke="currentColor" strokeLinecap="round" strokeWidth="2" />
        </svg>
      );
    case 'success':
      return (
        <svg
          aria-hidden="true"
          className="cc-state-panel__icon"
          fill="none"
          focusable="false"
          viewBox="0 0 24 24"
        >
          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.7" />
          <path
            d="m8.25 12.25 2.5 2.5 5-5.25"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.9"
          />
        </svg>
      );
    case 'disabled':
    default:
      return (
        <svg
          aria-hidden="true"
          className="cc-state-panel__icon"
          fill="none"
          focusable="false"
          viewBox="0 0 24 24"
        >
          <rect
            height="10"
            rx="2"
            stroke="currentColor"
            strokeWidth="1.7"
            width="14"
            x="5"
            y="10"
          />
          <path
            d="M8.5 10V7.5a3.5 3.5 0 0 1 7 0V10"
            stroke="currentColor"
            strokeLinecap="round"
            strokeWidth="1.7"
          />
        </svg>
      );
  }
}

export function StatePanel({ state, title, description, action, className }: StatePanelProps) {
  const classes = ['cc-state-panel', `cc-state-panel--${state}`, className ?? '']
    .filter(Boolean)
    .join(' ');

  const role =
    state === 'error' ? 'alert' : state === 'loading' || state === 'success' ? 'status' : undefined;

  return (
    <div
      aria-busy={state === 'loading' || undefined}
      aria-disabled={state === 'disabled' || undefined}
      className={classes}
      role={role}
    >
      <div className="cc-state-panel__emblem">
        <StateIcon state={state} />
      </div>
      <span className="sr-only">{STATE_LABELS[state]}: </span>
      <h2 className="cc-state-panel__title">{title}</h2>
      <p className="cc-state-panel__description">{description}</p>
      {action && <div className="cc-state-panel__action">{action}</div>}
    </div>
  );
}
