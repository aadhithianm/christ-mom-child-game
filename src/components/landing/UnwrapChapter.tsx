import { Link } from 'react-router-dom';
import type { LandingStateCopy } from '../../fixtures/eventFixtures';
import { Card, buttonClassName } from '../ui';

export interface UnwrapChapterProps {
  current: LandingStateCopy;
}

/**
 * Chapter 4 (80–100%): The Unwrap.
 * Provides an editorial close aligned to live backend state without leaking assignment mappings.
 */
export function UnwrapChapter({ current }: UnwrapChapterProps) {
  return (
    <section
      aria-labelledby="chapter-unwrap-heading"
      className="cc-landing-chapter-band cc-landing-chapter-band--right"
      data-chapter="3"
    >
      <Card
        as="article"
        className="cc-landing-interactive-card cc-landing-chapter-card"
        padding="lg"
        tone="elevated"
      >
        <div className="page-stack">
          <p className="step-number">Chapter 04 · The Unwrap</p>
          <h2 className="step-title" id="chapter-unwrap-heading">
            Ready When the Official Bell Rings
          </h2>
          <p className="muted-note">
            Every registered participant receives one secure sign-in link when the reveal opens. No
            child identity is ever shown before activation.
          </p>
          <div className="hero-actions">
            <Link
              className={`${buttonClassName({ variant: 'primary', size: 'md' })} cc-twinkle-cta`}
              to={current.ctaTo}
            >
              Continue to Exchange
            </Link>
            <Link
              className={buttonClassName({ variant: 'ghost', size: 'md' })}
              to="/register/status"
            >
              Already registered? Resend magic link
            </Link>
          </div>
        </div>
      </Card>
    </section>
  );
}
