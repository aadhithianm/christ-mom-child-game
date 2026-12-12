import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PageContainer, StudentShell } from '../components/layout';
import { Alert, Card, StatusBadge, buttonClassName } from '../components/ui';
import {
  EVENT_CONFIG_FIXTURE,
  LANDING_STATES,
  NON_PRODUCTION_FIXTURE_NOTICE,
  type LandingEventPhase,
} from '../fixtures/eventFixtures';
import './pages.css';

const PHASE_ORDER: readonly LandingEventPhase[] = [
  'before_registration',
  'registration_closed',
  'before_reveal',
  'after_reveal',
];

function VillageSleighIllustration() {
  return (
    <div className="village-frame">
      <svg
        aria-hidden="true"
        className="village-svg"
        focusable="false"
        viewBox="0 0 420 260"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect fill="#09251d" height="260" rx="8" width="420" x="0" y="0" />
        <circle cx="344" cy="54" fill="#d6ad60" fillOpacity="0.18" r="26" />
        <circle cx="344" cy="54" fill="#f8f2e7" fillOpacity="0.9" r="14" />
        <circle cx="72" cy="44" fill="#f8f2e7" fillOpacity="0.7" r="1.5" />
        <circle cx="132" cy="30" fill="#d6ad60" fillOpacity="0.85" r="2" />
        <circle cx="198" cy="58" fill="#f8f2e7" fillOpacity="0.65" r="1.5" />
        <circle cx="268" cy="36" fill="#d6ad60" fillOpacity="0.7" r="1.5" />
        <path
          d="M78 78 Q154 64 236 44"
          fill="none"
          stroke="#d6ad60"
          strokeDasharray="4 6"
          strokeOpacity="0.5"
          strokeWidth="1.25"
        />
        <g transform="translate(216 32)">
          <path
            d="M4 20 C14 20 22 14 34 14 L46 14 L42 22 L12 22 Z"
            fill="#8d2638"
            stroke="#d6ad60"
            strokeWidth="1.2"
          />
          <path d="M2 25 L48 25" stroke="#d6ad60" strokeLinecap="round" strokeWidth="1.5" />
          <circle cx="26" cy="10" fill="#f8f2e7" r="4" />
          <path d="M46 18 L66 15" stroke="#d6ad60" strokeOpacity="0.7" strokeWidth="1" />
          <path d="M68 12 L78 14 L74 20 L66 18 Z" fill="#d6ad60" />
        </g>
        <path
          d="M0 212 Q110 192 220 206 T420 200 L420 260 L0 260 Z"
          fill="#12372a"
          stroke="#d6ad60"
          strokeOpacity="0.24"
          strokeWidth="1"
        />
        <g fill="#0e2c22" stroke="#d6ad60" strokeOpacity="0.3" strokeWidth="1">
          <polygon points="54,198 76,136 98,198" />
          <polygon points="88,200 106,150 124,200" />
          <polygon points="310,198 332,140 354,198" />
          <polygon points="348,200 364,158 380,200" />
        </g>
        <g transform="translate(132 142)">
          <rect
            fill="#12372a"
            height="60"
            stroke="#d6ad60"
            strokeOpacity="0.4"
            strokeWidth="1"
            width="64"
            x="0"
            y="18"
          />
          <polygon
            fill="#8d2638"
            points="-6,18 32,-6 70,18"
            stroke="#d6ad60"
            strokeOpacity="0.45"
            strokeWidth="1"
          />
          <rect fill="#d6ad60" fillOpacity="0.88" height="16" rx="1" width="12" x="12" y="34" />
          <rect fill="#d6ad60" fillOpacity="0.88" height="16" rx="1" width="12" x="40" y="34" />
          <rect
            fill="#09251d"
            height="22"
            stroke="#d6ad60"
            strokeWidth="1"
            width="14"
            x="25"
            y="56"
          />
        </g>
        <g transform="translate(216 154)">
          <rect
            fill="#12372a"
            height="48"
            stroke="#d6ad60"
            strokeOpacity="0.4"
            strokeWidth="1"
            width="72"
            x="0"
            y="16"
          />
          <polygon
            fill="#09251d"
            points="-5,16 36,-4 77,16"
            stroke="#d6ad60"
            strokeOpacity="0.45"
            strokeWidth="1"
          />
          <rect fill="#d6ad60" fillOpacity="0.85" height="14" rx="1" width="14" x="14" y="30" />
          <rect fill="#d6ad60" fillOpacity="0.85" height="14" rx="1" width="14" x="44" y="30" />
        </g>
      </svg>
    </div>
  );
}

export function LandingPage() {
  const [phase, setPhase] = useState<LandingEventPhase>('before_registration');
  const current = LANDING_STATES[phase];

  return (
    <StudentShell activeNav="home" santaMessage={current.santaMessage}>
      <PageContainer size="default">
        <div className="page-stack">
          <div
            className="preview-toolbar"
            role="region"
            aria-label="Non-production fixture preview"
          >
            <span className="preview-toolbar-label">
              Non-production event state preview (Phase 02)
            </span>
            <div
              className="preview-pill-group"
              role="group"
              aria-label="Select event phase preview"
            >
              {PHASE_ORDER.map((item) => (
                <button
                  key={item}
                  aria-pressed={phase === item}
                  className="preview-pill"
                  onClick={() => {
                    setPhase(item);
                  }}
                  type="button"
                >
                  {LANDING_STATES[item].label}
                </button>
              ))}
            </div>
          </div>

          <Card padding="lg" tone="forest">
            <div className="hero-grid">
              <div>
                <p className="page-eyebrow">{EVENT_CONFIG_FIXTURE.eventName}</p>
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
                    Scheduled reveal: <strong>{EVENT_CONFIG_FIXTURE.revealAtLocalDisplay}</strong>
                  </span>
                </div>
              </div>

              <VillageSleighIllustration />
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

          <Alert title="Phase 02 Fixture Preview" tone="info">
            {NON_PRODUCTION_FIXTURE_NOTICE} Event state in production is fetched from the backend,
            not inferred from browser time.
          </Alert>
        </div>
      </PageContainer>
    </StudentShell>
  );
}
