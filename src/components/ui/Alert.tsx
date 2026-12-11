import type { ReactNode } from 'react';
import './ui.css';

export type AlertTone = 'info' | 'success' | 'warning' | 'error';

export interface AlertProps {
  tone: AlertTone;
  title?: string;
  children: ReactNode;
  action?: ReactNode;
  onDismiss?: () => void;
  className?: string;
}

const TONE_LABELS: Record<AlertTone, string> = {
  info: 'Information',
  success: 'Success',
  warning: 'Warning',
  error: 'Error',
};

function AlertIcon({ tone }: { tone: AlertTone }) {
  switch (tone) {
    case 'success':
      return (
        <svg
          aria-hidden="true"
          className="cc-alert__icon"
          fill="none"
          focusable="false"
          viewBox="0 0 20 20"
        >
          <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="1.6" />
          <path
            d="m6.75 10.25 2.15 2.15 4.35-4.6"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.7"
          />
        </svg>
      );
    case 'warning':
      return (
        <svg
          aria-hidden="true"
          className="cc-alert__icon"
          fill="none"
          focusable="false"
          viewBox="0 0 20 20"
        >
          <path
            d="M10 3.25 17.5 16.5H2.5L10 3.25Z"
            stroke="currentColor"
            strokeLinejoin="round"
            strokeWidth="1.6"
          />
          <path
            d="M10 8v3.75M10 14.25v.25"
            stroke="currentColor"
            strokeLinecap="round"
            strokeWidth="1.7"
          />
        </svg>
      );
    case 'error':
      return (
        <svg
          aria-hidden="true"
          className="cc-alert__icon"
          fill="none"
          focusable="false"
          viewBox="0 0 20 20"
        >
          <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="1.6" />
          <path
            d="m7.25 7.25 5.5 5.5m0-5.5-5.5 5.5"
            stroke="currentColor"
            strokeLinecap="round"
            strokeWidth="1.7"
          />
        </svg>
      );
    case 'info':
    default:
      return (
        <svg
          aria-hidden="true"
          className="cc-alert__icon"
          fill="none"
          focusable="false"
          viewBox="0 0 20 20"
        >
          <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="1.6" />
          <path
            d="M10 9v4.5M10 6.25v.25"
            stroke="currentColor"
            strokeLinecap="round"
            strokeWidth="1.8"
          />
        </svg>
      );
  }
}

export function Alert({ tone, title, children, action, onDismiss, className }: AlertProps) {
  const classes = ['cc-alert', `cc-alert--${tone}`, className ?? ''].filter(Boolean).join(' ');

  return (
    <div className={classes} role={tone === 'error' ? 'alert' : 'status'}>
      <AlertIcon tone={tone} />
      <div className="cc-alert__content">
        <span className="sr-only">{TONE_LABELS[tone]}: </span>
        {title && <p className="cc-alert__title">{title}</p>}
        <div className="cc-alert__body">{children}</div>
        {action && <div className="cc-alert__actions">{action}</div>}
      </div>
      {onDismiss && (
        <button
          aria-label="Dismiss notification"
          className="cc-alert__dismiss"
          onClick={onDismiss}
          type="button"
        >
          <svg
            aria-hidden="true"
            fill="none"
            focusable="false"
            height="16"
            viewBox="0 0 16 16"
            width="16"
          >
            <path
              d="m4 4 8 8m0-8-8 8"
              stroke="currentColor"
              strokeLinecap="round"
              strokeWidth="1.6"
            />
          </svg>
        </button>
      )}
    </div>
  );
}
