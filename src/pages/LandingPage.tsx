import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageContainer, StudentShell } from '../components/layout';
import { Alert, Card, StatusBadge, buttonClassName } from '../components/ui';
import { ChristmasWorldScene } from '../components/world';
import {
  EVENT_CONFIG_FIXTURE,
  LANDING_STATES,
  NON_PRODUCTION_FIXTURE_NOTICE,
  type LandingEventPhase,
} from '../fixtures/eventFixtures';
import {
  fetchPublicEventStatus,
  formatUtcInEventTimezone,
  type PublicEventStatus,
} from '../lib/registrationApi';
import './pages.css';

const PHASE_ORDER: readonly LandingEventPhase[] = [
  'before_registration',
  'registration_closed',
  'before_reveal',
  'after_reveal',
];

function deriveLandingPhase(status: PublicEventStatus): LandingEventPhase {
  if (status.revealActivatedAt) {
    return 'after_reveal';
  }
  if (status.assignmentsLocked) {
    return 'before_reveal';
  }
  if (!status.registrationOpen || status.participantsFrozen) {
    return 'registration_closed';
  }
  return 'before_registration';
}

export function LandingPage() {
  const [previewPhase, setPreviewPhase] = useState<LandingEventPhase>('before_registration');
  const [liveStatus, setLiveStatus] = useState<PublicEventStatus | null>(null);

  useEffect(() => {
    let active = true;
    void fetchPublicEventStatus().then((status) => {
      if (active && status) {
        setLiveStatus(status);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const activePhase = liveStatus ? deriveLandingPhase(liveStatus) : previewPhase;
  const current = LANDING_STATES[activePhase];
  const eventTitle = liveStatus?.eventName ?? EVENT_CONFIG_FIXTURE.eventName;
  const revealDisplay = liveStatus
    ? formatUtcInEventTimezone(liveStatus.revealAtUtc, liveStatus.timezone)
    : EVENT_CONFIG_FIXTURE.revealAtLocalDisplay;

  return (
    <StudentShell activeNav="home">
      <PageContainer size="default">
        <div className="page-stack">
          {!liveStatus && (
            <div
              className="preview-toolbar"
              role="region"
              aria-label="Non-production fixture preview"
            >
              <span className="preview-toolbar-label">
                Non-production event state preview (no backend session)
              </span>
              <div
                className="preview-pill-group"
                role="group"
                aria-label="Select event phase preview"
              >
                {PHASE_ORDER.map((item) => (
                  <button
                    key={item}
                    aria-pressed={previewPhase === item}
                    className="preview-pill"
                    onClick={() => {
                      setPreviewPhase(item);
                    }}
                    type="button"
                  >
                    {LANDING_STATES[item].label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <Card padding="lg" tone="forest">
            <div className="hero-grid">
              <div>
                <p className="page-eyebrow">{eventTitle}</p>
                <h1 className="page-heading">{current.headline}</h1>
                <p className="page-lead">{current.subheadline}</p>

                <div className="hero-actions">
                  <Link
                    className={buttonClassName({ variant: 'primary', size: 'lg' })}
                    to={current.ctaTo}
                  >
                    {current.ctaLabel}
                  </Link>
                  <Link
                    className={buttonClassName({ variant: 'secondary', size: 'md' })}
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

          <section aria-labelledby="how-it-works-heading">
            <h2 className="page-eyebrow" id="how-it-works-heading">
              How the Exchange Works
            </h2>
            <div className="steps-grid" style={{ marginTop: '0.75rem' }}>
              <Card as="article" padding="md" tone="elevated">
                <p className="step-number">01 · REGISTER</p>
                <h3 className="step-title">Claim with Two Details</h3>
                <p className="step-copy">
                  Verify your place with your student registration number and email address. Your
                  record locks immediately once confirmed.
                </p>
              </Card>

              <Card as="article" padding="md" tone="elevated">
                <p className="step-number">02 · WAIT</p>
                <h3 className="step-title">One Secret Circular Draw</h3>
                <p className="step-copy">
                  When registration closes, every verified participant is paired in a private
                  one-to-one cycle with zero self-assignments.
                </p>
              </Card>

              <Card as="article" padding="md" tone="elevated">
                <p className="step-number">03 · UNWRAP</p>
                <h3 className="step-title">Meet Your Christmas Child</h3>
                <p className="step-copy">
                  On reveal day, sign in from your reveal email to view only your assigned child.
                  Your Christmas Mom remains a secret until the exchange.
                </p>
              </Card>
            </div>
          </section>

          {!liveStatus && (
            <Alert title="Fixture Preview" tone="info">
              {NON_PRODUCTION_FIXTURE_NOTICE} Event state in production is fetched from the backend,
              not inferred from browser time.
            </Alert>
          )}
        </div>
      </PageContainer>
    </StudentShell>
  );
}
