import { useId, type ReactNode } from 'react';
import './ui.css';

export type CardTone = 'forest' | 'ivory' | 'elevated';
export type CardPadding = 'sm' | 'md' | 'lg';
export type CardElement = 'section' | 'article' | 'div';

export interface CardProps {
  children: ReactNode;
  title?: string;
  eyebrow?: string;
  subtitle?: string;
  tone?: CardTone;
  padding?: CardPadding;
  className?: string;
  as?: CardElement;
  ariaLabelledBy?: string;
}

export function Card({
  children,
  title,
  eyebrow,
  subtitle,
  tone = 'forest',
  padding = 'md',
  className,
  as = 'section',
  ariaLabelledBy,
}: CardProps) {
  const generatedTitleId = useId();
  const hasHeader = Boolean(eyebrow || title || subtitle);
  const resolvedLabelledBy =
    ariaLabelledBy ?? (title && as !== 'div' ? generatedTitleId : undefined);

  const classes = ['cc-card', `cc-card--${tone}`, `cc-card--pad-${padding}`, className ?? '']
    .filter(Boolean)
    .join(' ');

  const Element = as;

  return (
    <Element aria-labelledby={resolvedLabelledBy} className={classes}>
      {hasHeader && (
        <header className="cc-card__header">
          {eyebrow && <p className="cc-card__eyebrow">{eyebrow}</p>}
          {title && (
            <h2 className="cc-card__title" id={generatedTitleId}>
              {title}
            </h2>
          )}
          {subtitle && <p className="cc-card__subtitle">{subtitle}</p>}
        </header>
      )}
      <div className="cc-card__body">{children}</div>
    </Element>
  );
}
