import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PageContainer, StudentAuthGuard, StudentShell } from '../components/layout';
import { Alert, Button, Card, StatusBadge, buttonClassName } from '../components/ui';
import { ChristmasWorldScene } from '../components/world';
import {
  EVENT_CONFIG_FIXTURE,
  NON_PRODUCTION_FIXTURE_NOTICE,
  REVEAL_COUNTDOWN_FIXTURE,
  STUDENT_ASSIGNED_CHILD_FIXTURE,
  STUDENT_SESSION_FIXTURE,
} from '../fixtures/eventFixtures';
import { useAuth } from '../lib/authContext';
import { formatUtcInEventTimezone } from '../lib/registrationApi';
import { computeInformationalCountdown } from '../lib/studentApi';
import './pages.css';

type DashboardPreviewMode = 'waiting' | 'revealed';

function DashboardPreviewContent() {
  const [mode, setMode] = useState<DashboardPreviewMode>('waiting');
  const [signedOutNotice, setSignedOutNotice] = useState(false);

  return (
    <>
      <div className="preview-toolbar" role="region" aria-label="Non-production state preview">
        <span className="preview-toolbar-label">
          Non-production dashboard preview (Supabase unconfigured)
        </span>
        <div className="preview-pill-group" role="group" aria-label="Dashboard phase">
          <button
            aria-pressed={mode === 'waiting'}
            className="preview-pill"
            onClick={() => {
              setMode('waiting');
            }}
            type="button"
          >
            Waiting for Reveal
          </button>
          <button
            aria-pressed={mode === 'revealed'}
            className="preview-pill"
            onClick={() => {
              setMode('revealed');
            }}
            type="button"
          >
            Post-Reveal Student View
          </button>
        </div>
      </div>

      <header className="page-header">
        <div className="page-header-row">
          <div>
            <p className="page-eyebrow">Student Dashboard</p>
            <h1 className="page-heading">Welcome, {STUDENT_SESSION_FIXTURE.fullName}</h1>
          </div>
          <Button
            onClick={() => {
              setSignedOutNotice(true);
            }}
            size="sm"
            variant="ghost"
          >
            Sign out
          </Button>
        </div>
      </header>

      {signedOutNotice && (
        <Alert
          onDismiss={() => {
            setSignedOutNotice(false);
          }}
          title="Preview sign-out"
          tone="info"
        >
          In production, signing out clears your session token immediately and returns you to the
          public landing page.
        </Alert>
      )}

      {mode === 'waiting' ? (
        <>
          <Card
            eyebrow="Scheduled Reveal Countdown"
            padding="lg"
            subtitle={`Configured for ${EVENT_CONFIG_FIXTURE.revealAtLocalDisplay} (${EVENT_CONFIG_FIXTURE.timezone})`}
            title="Your Surprise Is Being Prepared"
            tone="forest"
          >
            <div className="page-stack">
              <div className="countdown-grid" aria-label="Informational reveal countdown">
                <div className="countdown-unit">
                  <span className="countdown-number">{REVEAL_COUNTDOWN_FIXTURE.days}</span>
                  <span className="countdown-label">Days</span>
                </div>
                <div className="countdown-unit">
                  <span className="countdown-number">{REVEAL_COUNTDOWN_FIXTURE.hours}</span>
                  <span className="countdown-label">Hours</span>
                </div>
                <div className="countdown-unit">
                  <span className="countdown-number">{REVEAL_COUNTDOWN_FIXTURE.minutes}</span>
                  <span className="countdown-label">Minutes</span>
                </div>
              </div>

              <p className="muted-note">
                This countdown is informational only. Your Christmas Child is unlocked solely when
                the backend reveal activates.
              </p>
            </div>
          </Card>

          <Card eyebrow="Village Square Watch" padding="md" tone="elevated">
            <ChristmasWorldScene
              eyebrow="Waiting Sleigh Pass"
              message="Your surprise is being prepared."
              mode="waiting"
            />
          </Card>

          <Card eyebrow="Your Registration" padding="md" tone="elevated">
            <dl className="detail-list">
              <div className="detail-item">
                <dt className="detail-label">Registration Status</dt>
                <dd className="detail-value">
                  <StatusBadge label="Verified & Locked" tone="success" />
                </dd>
              </div>
              <div className="detail-item">
                <dt className="detail-label">Registration Number</dt>
                <dd className="detail-value detail-value-mono">{STUDENT_SESSION_FIXTURE.regNo}</dd>
              </div>
              <div className="detail-item">
                <dt className="detail-label">Verified Email</dt>
                <dd className="detail-value">{STUDENT_SESSION_FIXTURE.maskedEmail}</dd>
              </div>
              <div className="detail-item">
                <dt className="detail-label">Assignment Visibility</dt>
                <dd className="detail-value">Locked until reveal activation</dd>
              </div>
            </dl>
          </Card>
        </>
      ) : (
        <Card
          eyebrow="Your Assigned Christmas Child"
          padding="lg"
          title={STUDENT_ASSIGNED_CHILD_FIXTURE.childName}
          tone="forest"
        >
          <div className="page-stack">
            <div>
              <StatusBadge label="Reveal Active" tone="success" />
            </div>

            <dl className="detail-list">
              <div className="detail-item">
                <dt className="detail-label">Child Registration Number</dt>
                <dd className="detail-value detail-value-mono">
                  {STUDENT_ASSIGNED_CHILD_FIXTURE.childRegNo}
                </dd>
              </div>
              <div className="detail-item">
                <dt className="detail-label">Gift Exchange</dt>
                <dd className="detail-value">
                  {STUDENT_ASSIGNED_CHILD_FIXTURE.exchangeDateDisplay} ·{' '}
                  {STUDENT_ASSIGNED_CHILD_FIXTURE.exchangeLocation}
                </dd>
              </div>
            </dl>

            <p className="muted-note">
              You see only your own assigned Christmas Child. Your Christmas Mom remains secret
              until the official gift exchange.
            </p>

            <div className="form-actions">
              <Link className={buttonClassName({ variant: 'primary' })} to="/reveal">
                Replay gift reveal
              </Link>
            </div>
          </div>
        </Card>
      )}

      <Alert title="Non-production preview" tone="info">
        {NON_PRODUCTION_FIXTURE_NOTICE}
      </Alert>
    </>
  );
}

function AuthenticatedDashboardContent() {
  const navigate = useNavigate();
  const { profile, signOut } = useAuth();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);
    return () => {
      window.clearInterval(interval);
    };
  }, []);

  if (!profile) {
    return null;
  }

  const isRevealed = Boolean(profile.revealActivatedAt);
  const countdown = computeInformationalCountdown(profile.revealAtUtc, nowMs);
  const revealDisplay = formatUtcInEventTimezone(profile.revealAtUtc, profile.timezone);

  async function handleSignOut() {
    setSigningOut(true);
    await signOut();
    void navigate('/');
  }

  return (
    <>
      <header className="page-header">
        <div className="page-header-row">
          <div>
            <p className="page-eyebrow">{profile.eventName}</p>
            <h1 className="page-heading">Welcome, {profile.fullName}</h1>
          </div>
          <Button
            disabled={signingOut}
            loading={signingOut}
            onClick={() => void handleSignOut()}
            size="sm"
            variant="ghost"
          >
            Sign out
          </Button>
        </div>
      </header>

      {isRevealed ? (
        <Card
          eyebrow="Reveal Is Active"
          padding="lg"
          subtitle={`Activated in ${profile.timezone}`}
          title="Your Christmas Child Is Waiting!"
          tone="forest"
        >
          <div className="page-stack">
            <div>
              <StatusBadge label="Reveal Active" tone="success" />
            </div>
            <p className="page-lead">
              The official reveal has opened. Step into the gift reveal to view your assigned
              Christmas Child. Your Christmas Mom remains a secret until gift exchange day.
            </p>
            <div className="form-actions">
              <Link className={buttonClassName({ variant: 'primary', size: 'lg' })} to="/reveal">
                Open your gift
              </Link>
            </div>
          </div>
        </Card>
      ) : (
        <>
          <Card
            eyebrow="Scheduled Reveal Countdown"
            padding="lg"
            subtitle={`Configured for ${revealDisplay}`}
            title="Your Surprise Is Being Prepared"
            tone="forest"
          >
            <div className="page-stack">
              <div className="countdown-grid" aria-label="Informational reveal countdown">
                <div className="countdown-unit">
                  <span className="countdown-number">{countdown.days}</span>
                  <span className="countdown-label">Days</span>
                </div>
                <div className="countdown-unit">
                  <span className="countdown-number">{countdown.hours}</span>
                  <span className="countdown-label">Hours</span>
                </div>
                <div className="countdown-unit">
                  <span className="countdown-number">{countdown.minutes}</span>
                  <span className="countdown-label">Minutes</span>
                </div>
              </div>

              <p className="muted-note">
                This countdown is informational only. Your Christmas Child is unlocked solely when
                the backend reveal activates.
              </p>
            </div>
          </Card>

          <Card eyebrow="Village Square Watch" padding="md" tone="elevated">
            <ChristmasWorldScene
              eyebrow="Waiting Sleigh Pass"
              message="Your surprise is being prepared."
              mode="waiting"
            />
          </Card>
        </>
      )}

      <Card eyebrow="Your Verified Registration" padding="md" tone="elevated">
        <dl className="detail-list">
          <div className="detail-item">
            <dt className="detail-label">Registration Status</dt>
            <dd className="detail-value">
              <StatusBadge label="Verified & Locked" tone="success" />
            </dd>
          </div>
          <div className="detail-item">
            <dt className="detail-label">Registration Number</dt>
            <dd className="detail-value detail-value-mono">{profile.regNo}</dd>
          </div>
          <div className="detail-item">
            <dt className="detail-label">Verified Email</dt>
            <dd className="detail-value">{profile.maskedEmail}</dd>
          </div>
          <div className="detail-item">
            <dt className="detail-label">Assignment Visibility</dt>
            <dd className="detail-value">
              {isRevealed ? 'Ready on Reveal page' : 'Hidden until reveal activation'}
            </dd>
          </div>
        </dl>
      </Card>
    </>
  );
}

export function DashboardPage() {
  const { status, profile } = useAuth();
  const santaMessage =
    status === 'authenticated' && profile?.revealActivatedAt
      ? 'Your mission is to make someone smile.'
      : undefined;

  return (
    <StudentShell activeNav="dashboard" santaMessage={santaMessage}>
      <PageContainer size="default">
        <div className="page-stack">
          <StudentAuthGuard unconfiguredFallback={<DashboardPreviewContent />}>
            <AuthenticatedDashboardContent />
          </StudentAuthGuard>
        </div>
      </PageContainer>
    </StudentShell>
  );
}
