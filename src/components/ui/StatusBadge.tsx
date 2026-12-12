import './ui.css';

export type StatusBadgeTone = 'neutral' | 'success' | 'warning' | 'error' | 'accent';

export interface StatusBadgeProps {
  tone: StatusBadgeTone;
  label: string;
  className?: string;
}

function BadgeIcon({ tone }: { tone: StatusBadgeTone }) {
  switch (tone) {
    case 'success':
      return (
        <svg
          aria-hidden="true"
          className="cc-badge__icon"
          fill="none"
          focusable="false"
          viewBox="0 0 16 16"
        >
          <path
            d="m3.5 8.2 3 3 6-6.4"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.8"
          />
        </svg>
      );
    case 'warning':
      return (
        <svg
          aria-hidden="true"
          className="cc-badge__icon"
          fill="none"
          focusable="false"
          viewBox="0 0 16 16"
        >
          <circle cx="8" cy="8" r="5.75" stroke="currentColor" strokeWidth="1.5" />
          <path
            d="M8 5v3.25l2 1.25"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.5"
          />
        </svg>
      );
    case 'error':
      return (
        <svg
          aria-hidden="true"
          className="cc-badge__icon"
          fill="none"
          focusable="false"
          viewBox="0 0 16 16"
        >
          <path
            d="m4.5 4.5 7 7m0-7-7 7"
            stroke="currentColor"
            strokeLinecap="round"
            strokeWidth="1.8"
          />
        </svg>
      );
    case 'accent':
      return (
        <svg
          aria-hidden="true"
          className="cc-badge__icon"
          fill="none"
          focusable="false"
          viewBox="0 0 16 16"
        >
          <path
            d="M8 2 9.4 6.6 14 8 9.4 9.4 8 14 6.6 9.4 2 8l4.6-1.4L8 2Z"
            stroke="currentColor"
            strokeLinejoin="round"
            strokeWidth="1.35"
          />
        </svg>
      );
    case 'neutral':
    default:
      return (
        <svg
          aria-hidden="true"
          className="cc-badge__icon"
          fill="none"
          focusable="false"
          viewBox="0 0 16 16"
        >
          <circle cx="8" cy="8" r="3" fill="currentColor" />
        </svg>
      );
  }
}

export function StatusBadge({ tone, label, className }: StatusBadgeProps) {
  const classes = ['cc-badge', `cc-badge--${tone}`, className ?? ''].filter(Boolean).join(' ');

  return (
    <span className={classes}>
      <BadgeIcon tone={tone} />
      <span>{label}</span>
    </span>
  );
}
