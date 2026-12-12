import { useState } from 'react';
import { Button, Card } from '../ui';

export type SantaMessageVariant = 'student' | 'admin';

export interface SantaMessageCardProps {
  message: string;
  eyebrow?: string;
  variant?: SantaMessageVariant;
  dismissible?: boolean;
  onDismiss?: () => void;
  className?: string;
}

function SleighStarEmblem() {
  return (
    <svg
      aria-hidden="true"
      className="cc-santa-emblem"
      fill="none"
      focusable="false"
      height="28"
      viewBox="0 0 28 28"
      width="28"
    >
      <path
        d="M14 3.5L15.45 7.55L19.5 9L15.45 10.45L14 14.5L12.55 10.45L8.5 9L12.55 7.55L14 3.5Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.35"
      />
      <path
        d="M5 19.5C8.5 19.5 11.5 18 14.5 16.5C16.75 15.38 19.25 15.25 22 16.25"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.35"
      />
      <path
        d="M6.5 22.5H20.5C22.25 22.5 23.5 21.45 24 20"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.35"
      />
      <circle cx="22.5" cy="8.5" fill="currentColor" r="1" />
    </svg>
  );
}

export function SantaMessageCard({
  message,
  eyebrow,
  variant = 'student',
  dismissible = true,
  onDismiss,
  className,
}: SantaMessageCardProps) {
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) {
    return null;
  }

  const label = eyebrow ?? (variant === 'admin' ? 'Holiday Operations Note' : 'Santa’s Dispatch');

  const handleDismiss = () => {
    setDismissed(true);
    onDismiss?.();
  };

  const cardClasses = ['cc-santa-card', `cc-santa-card--${variant}`, className]
    .filter(Boolean)
    .join(' ');

  return (
    <aside aria-label="Message from Santa" className="cc-santa-region">
      <Card as="div" className={cardClasses} padding="sm" tone="forest">
        <div className="cc-santa-layout">
          <div className="cc-santa-body">
            <span aria-hidden="true" className="cc-santa-emblem-wrap">
              <SleighStarEmblem />
            </span>
            <div className="cc-santa-copy">
              <p className="cc-santa-eyebrow">{label}</p>
              <p className="cc-santa-message">{message}</p>
            </div>
          </div>

          {dismissible ? (
            <div className="cc-santa-actions">
              <Button
                aria-label="Dismiss Santa message"
                className="cc-santa-dismiss"
                onClick={handleDismiss}
                size="sm"
                type="button"
                variant="ghost"
              >
                Dismiss
              </Button>
            </div>
          ) : null}
        </div>
      </Card>
    </aside>
  );
}
