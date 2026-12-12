import { Link } from 'react-router-dom';
import type { LandingStateCopy } from '../../fixtures/eventFixtures';
import { useChristmasInteraction } from '../interactions';
import { Card, StatusBadge, buttonClassName } from '../ui';

export interface LandingHeroProps {
  eventTitle: string;
  revealDisplay: string;
  current: LandingStateCopy;
}

/**
 * Chapter 1 (0–25%): Invitation.
 * Anchored left so the 3D snowy village, cottages, pine tree, and sleigh stay open on the right.
 */
export function LandingHero({ eventTitle, revealDisplay, current }: LandingHeroProps) {
  const interaction = useChristmasInteraction();

  return (
    <section
      aria-labelledby="chapter-invitation-heading"
      className="cc-landing-chapter-band cc-landing-chapter-band--hero cc-story-section--in"
      data-chapter="0"
    >
      <Card className="cc-landing-interactive-card cc-landing-hero-card" padding="lg" tone="forest">
        <p className="page-eyebrow">{eventTitle}</p>
        <h1 className="page-heading" id="chapter-invitation-heading">
          {current.headline}
        </h1>
        <p className="page-lead" style={{ marginTop: '0.75rem' }}>
          {current.subheadline}
        </p>

        <div className="hero-actions">
          <Link
            className={`${buttonClassName({ variant: 'primary', size: 'lg' })} cc-twinkle-cta`}
            onClick={(e) => {
              const rect = e.currentTarget
                .closest('.cc-interaction-surface')
                ?.getBoundingClientRect();
              if (rect) {
                interaction?.triggerCtaPulse(e.clientX, e.clientY, rect);
              }
            }}
            to={current.ctaTo}
          >
            {current.ctaLabel}
          </Link>
          <Link
            className={`${buttonClassName({ variant: 'secondary', size: 'md' })} cc-twinkle-cta`}
            to="/dashboard"
          >
            Student Dashboard
          </Link>
        </div>

        <div className="hero-meta-row">
          <StatusBadge label={current.statusLabel} tone={current.statusTone} />
          <span>
            Scheduled reveal: <strong>{revealDisplay}</strong>
          </span>
        </div>
      </Card>
    </section>
  );
}
