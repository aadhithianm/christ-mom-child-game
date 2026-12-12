import { Link } from 'react-router-dom';
import type { LandingStateCopy } from '../../fixtures/eventFixtures';
import { useChristmasInteraction } from '../interactions';
import { Card, StatusBadge, buttonClassName } from '../ui';
import { ChristmasWorldScene } from '../world';

export interface LandingChaptersProps {
  eventTitle: string;
  revealDisplay: string;
  current: LandingStateCopy;
}

const CHAPTER_LABELS = ['Invitation', 'Join the Magic', 'The Waiting', 'The Unwrap'] as const;

export function LandingChapters({ eventTitle, revealDisplay, current }: LandingChaptersProps) {
  const interaction = useChristmasInteraction();
  const activeChapter = interaction?.activeChapter ?? 0;

  return (
    <>
      {/* Subtle accessible chapter milestone strip */}
      <nav aria-label="Story chapters" className="preview-toolbar">
        <span className="preview-toolbar-label">Chapter: {CHAPTER_LABELS[activeChapter]}</span>
        <div className="preview-pill-group">
          {CHAPTER_LABELS.map((label, idx) => (
            <span
              className="preview-pill"
              aria-current={activeChapter === idx ? 'step' : undefined}
              key={label}
              style={{
                borderColor:
                  activeChapter === idx ? 'rgba(214, 173, 96, 0.7)' : 'rgba(214, 173, 96, 0.2)',
                color: activeChapter === idx ? '#f8f2e7' : undefined,
              }}
            >
              0{String(idx + 1)} · {label}
            </span>
          ))}
        </div>
      </nav>

      {/* Chapter 1 (0–25%): Invitation */}
      <section aria-labelledby="chapter-invitation-heading" data-chapter="0">
        <Card padding="lg" tone="forest">
          <div className="hero-grid">
            <div>
              <p className="page-eyebrow">{eventTitle}</p>
              <h1 className="page-heading" id="chapter-invitation-heading">
                {current.headline}
              </h1>
              <p className="page-lead">{current.subheadline}</p>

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
            </div>

            <ChristmasWorldScene
              eyebrow="Santa’s Sleigh Dispatch"
              message={current.santaMessage}
              mode="landing"
            />
          </div>
        </Card>
      </section>

      {/* Chapter 2 (25–55%): Join the Magic */}
      <section aria-labelledby="how-it-works-heading" data-chapter="1">
        <h2 className="page-eyebrow" id="how-it-works-heading">
          Join the Magic · How the Exchange Works
        </h2>
        <div className="steps-grid" style={{ marginTop: '0.75rem' }}>
          <Card as="article" padding="md" tone="elevated">
            <p className="step-number">01 · REGISTER</p>
            <h3 className="step-title">Claim with Two Details</h3>
            <p className="step-copy">
              Verify your place with your student registration number and email address. Your record
              locks immediately once confirmed.
            </p>
          </Card>

          <Card as="article" padding="md" tone="elevated">
            <p className="step-number">02 · WAIT</p>
            <h3 className="step-title">One Secret Circular Draw</h3>
            <p className="step-copy">
              When registration closes, every verified participant is paired in a private one-to-one
              cycle with zero self-assignments.
            </p>
          </Card>

          <Card as="article" padding="md" tone="elevated">
            <p className="step-number">03 · UNWRAP</p>
            <h3 className="step-title">Meet Your Christmas Child</h3>
            <p className="step-copy">
              On reveal day, sign in from your reveal email to view only your assigned child. Your
              Christmas Mom remains a secret until the exchange.
            </p>
          </Card>
        </div>
      </section>

      {/* Chapter 3 (55–80%): The Waiting */}
      <section aria-labelledby="chapter-waiting-heading" data-chapter="2">
        <Card as="article" padding="md" tone="forest">
          <div className="page-stack">
            <p className="step-number">Chapter 03 · The Waiting</p>
            <h2 className="step-title" id="chapter-waiting-heading">
              Quietly Prepared Behind Closed Doors
            </h2>
            <p className="page-lead">
              While the village prepares for Christmas Eve, all participant pairings remain sealed
              on the server. Checking your status confirms your verified seat without ever showing
              another student&apos;s match.
            </p>
          </div>
        </Card>
      </section>

      {/* Chapter 4 (80–100%): The Unwrap */}
      <section aria-labelledby="chapter-unwrap-heading" data-chapter="3">
        <Card as="article" padding="lg" tone="elevated">
          <div className="page-stack">
            <p className="step-number">Chapter 04 · The Unwrap</p>
            <h2 className="step-title" id="chapter-unwrap-heading">
              Ready When the Official Bell Rings
            </h2>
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
    </>
  );
}
