import { Link } from 'react-router-dom';
import type { LandingStateCopy } from '../../fixtures/eventFixtures';
import { useChristmasInteraction } from '../interactions';
import { Button, Card, StatusBadge, buttonClassName } from '../ui';
import { ChristmasWorldScene } from '../world';
import './landing.css';

export interface LandingChaptersProps {
  eventTitle: string;
  revealDisplay: string;
  current: LandingStateCopy;
}

const CHAPTER_LABELS = ['Invitation', 'Join the Magic', 'The Waiting', 'The Unwrap'] as const;

export function LandingChapters({ eventTitle, revealDisplay, current }: LandingChaptersProps) {
  const interaction = useChristmasInteraction();
  const activeChapter = interaction?.activeChapter ?? 0;
  const warmedCount = interaction?.warmedLanterns.length ?? 0;
  const chimeCount = interaction?.treeChimeCount ?? 0;

  const handleLightNextLantern = () => {
    if (!interaction) {
      return;
    }
    const nextId = interaction.warmedLanterns.includes('west') ? 'east' : 'west';
    interaction.toggleLantern(nextId);
  };

  return (
    <div className="cc-landing-story">
      {/* Persistent full-page 3D backdrop + HUD controls */}
      <ChristmasWorldScene
        eyebrow="Santa’s Sleigh Dispatch"
        message={current.santaMessage}
        mode="landing"
        variant="immersive"
      />

      {/* Chapter milestone bar */}
      <nav aria-label="Story chapters" className="preview-toolbar cc-landing-interactive-card">
        <span className="preview-toolbar-label">Chapter: {CHAPTER_LABELS[activeChapter]}</span>
        <div className="preview-pill-group">
          {CHAPTER_LABELS.map((label, idx) => (
            <span
              aria-current={activeChapter === idx ? 'step' : undefined}
              className="preview-pill"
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
      <section
        aria-labelledby="chapter-invitation-heading"
        className="cc-landing-chapter-band"
        data-chapter="0"
      >
        <Card
          className="cc-landing-interactive-card cc-landing-hero-card"
          padding="lg"
          tone="forest"
        >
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

      {/* Playable 3D Village Micro-Interactions HUD */}
      <section
        aria-label="Interactive village activities"
        className="cc-play-bar cc-landing-interactive-card"
      >
        <div className="page-stack" style={{ gap: '0.35rem' }}>
          <span className="page-eyebrow">Explore the Winter Village</span>
          <p aria-live="polite" className="cc-play-note">
            {interaction?.playNote ??
              'Move your pointer to guide Santa’s sleigh, or click lanterns, tree ornaments, and sky stars.'}{' '}
            <strong>
              ({String(warmedCount)}/2 lanterns lit · {String(chimeCount)} tree chimes)
            </strong>
          </p>
        </div>

        <div className="cc-play-actions">
          <Button onClick={handleLightNextLantern} size="sm" type="button" variant="secondary">
            Light lantern
          </Button>
          <Button
            onClick={() => {
              interaction?.triggerTreeChime();
            }}
            size="sm"
            type="button"
            variant="secondary"
          >
            Chime tree
          </Button>
          <Button
            onClick={() => {
              interaction?.requestSleighWave();
            }}
            size="sm"
            type="button"
            variant="ghost"
          >
            Wave to Santa
          </Button>
        </div>
      </section>

      {/* Chapter 2 (25–55%): Join the Magic */}
      <section
        aria-labelledby="how-it-works-heading"
        className="cc-landing-chapter-band cc-landing-chapter-band--right"
        data-chapter="1"
      >
        <div
          className="cc-landing-interactive-card cc-landing-chapter-card cc-landing-chapter-card--wide"
          style={{ borderRadius: '0.5rem', padding: '1.25rem' }}
        >
          <h2 className="page-eyebrow" id="how-it-works-heading">
            Join the Magic · How the Exchange Works
          </h2>
          <div className="steps-grid" style={{ marginTop: '0.875rem' }}>
            <Card as="article" padding="sm" tone="elevated">
              <p className="step-number">01 · REGISTER</p>
              <h3 className="step-title">Claim with Two Details</h3>
              <p className="step-copy">
                Verify your place with your student registration number and email address. Your
                record locks immediately once confirmed.
              </p>
            </Card>

            <Card as="article" padding="sm" tone="elevated">
              <p className="step-number">02 · WAIT</p>
              <h3 className="step-title">One Secret Circular Draw</h3>
              <p className="step-copy">
                When registration closes, every verified participant is paired in a private
                one-to-one cycle with zero self-assignments.
              </p>
            </Card>

            <Card as="article" padding="sm" tone="elevated">
              <p className="step-number">03 · UNWRAP</p>
              <h3 className="step-title">Meet Your Christmas Child</h3>
              <p className="step-copy">
                On reveal day, sign in from your reveal email to view only your assigned child. Your
                Christmas Mom remains a secret until the exchange.
              </p>
            </Card>
          </div>
        </div>
      </section>

      {/* Chapter 3 (55–80%): The Waiting */}
      <section
        aria-labelledby="chapter-waiting-heading"
        className="cc-landing-chapter-band"
        data-chapter="2"
      >
        <Card
          as="article"
          className="cc-landing-interactive-card cc-landing-chapter-card"
          padding="md"
          tone="forest"
        >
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
    </div>
  );
}
