import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PageContainer, StudentAuthGuard, StudentShell } from '../components/layout';
import { Alert, Button, Card, StatePanel, StatusBadge, buttonClassName } from '../components/ui';
import {
  EVENT_CONFIG_FIXTURE,
  NON_PRODUCTION_FIXTURE_NOTICE,
  STUDENT_ASSIGNED_CHILD_FIXTURE,
} from '../fixtures/eventFixtures';
import { useAuth } from '../lib/authContext';
import { formatUtcInEventTimezone } from '../lib/registrationApi';
import './pages.css';

type RevealPreviewMode = 'locked' | 'ready';

function GiftBoxEmblem() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      height="64"
      viewBox="0 0 64 64"
      width="64"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect
        fill="#8d2638"
        height="30"
        rx="3"
        stroke="#d6ad60"
        strokeWidth="1.5"
        width="40"
        x="12"
        y="24"
      />
      <rect
        fill="#12372a"
        height="10"
        rx="2"
        stroke="#d6ad60"
        strokeWidth="1.5"
        width="46"
        x="9"
        y="16"
      />
      <line stroke="#d6ad60" strokeWidth="2.5" x1="32" x2="32" y1="16" y2="54" />
      <path
        d="M32 16 C25 7 18 11 22 16 Z M32 16 C39 7 46 11 42 16 Z"
        fill="none"
        stroke="#d6ad60"
        strokeWidth="1.5"
      />
    </svg>
  );
}

function RevealPreviewContent() {
  const [mode, setMode] = useState<RevealPreviewMode>('ready');
  const [isUnwrapped, setIsUnwrapped] = useState(true);
  const [replayNonce, setReplayNonce] = useState(0);

  function handleReplay() {
    setIsUnwrapped(true);
    setReplayNonce((prev) => prev + 1);
  }

  return (
    <>
      <div className="preview-toolbar" role="region" aria-label="Non-production state preview">
        <span className="preview-toolbar-label">
          Non-production reveal state preview (Supabase unconfigured)
        </span>
        <div className="preview-pill-group" role="group" aria-label="Reveal state">
          <button
            aria-pressed={mode === 'locked'}
            className="preview-pill"
            onClick={() => {
              setMode('locked');
            }}
            type="button"
          >
            Pre-Reveal Locked
          </button>
          <button
            aria-pressed={mode === 'ready'}
            className="preview-pill"
            onClick={() => {
              setMode('ready');
              setIsUnwrapped(true);
            }}
            type="button"
          >
            Ready Gift Reveal
          </button>
        </div>
      </div>

      <header className="page-header">
        <p className="page-eyebrow">Official Reveal</p>
        <h1 className="page-heading">
          {mode === 'ready' ? 'Your Christmas Child' : 'Reveal Locked Until Activation'}
        </h1>
      </header>

      {mode === 'locked' ? (
        <Card padding="lg" tone="forest">
          <StatePanel
            action={
              <Link className={buttonClassName({ variant: 'secondary' })} to="/dashboard">
                Back to dashboard
              </Link>
            }
            description={`The official reveal activates at ${EVENT_CONFIG_FIXTURE.revealAtLocalDisplay}. Check back once your reveal notification arrives.`}
            state="disabled"
            title="Your gift is still wrapped"
          />
        </Card>
      ) : (
        <Card padding="lg" tone="forest">
          <div className="page-stack">
            {!isUnwrapped ? (
              <div className="reveal-keepsake">
                <GiftBoxEmblem />
                <h2 className="reveal-child-name">A Gift Awaits You</h2>
                <p className="muted-note">Open your gift to view your assigned Christmas Child.</p>
                <div
                  className="form-actions"
                  style={{ justifyContent: 'center', marginTop: '1.25rem' }}
                >
                  <Button onClick={handleReplay} variant="primary">
                    Open your gift
                  </Button>
                </div>
              </div>
            ) : (
              <div key={replayNonce} className="reveal-keepsake reveal-stage-animated">
                <GiftBoxEmblem />
                <div style={{ marginTop: '0.75rem' }}>
                  <StatusBadge label="Official Assignment" tone="accent" />
                </div>
                <h2 className="reveal-child-name">{STUDENT_ASSIGNED_CHILD_FIXTURE.childName}</h2>
                <p className="reveal-child-reg">{STUDENT_ASSIGNED_CHILD_FIXTURE.childRegNo}</p>
                <p className="muted-note" style={{ marginTop: '1rem' }}>
                  Exchange: {STUDENT_ASSIGNED_CHILD_FIXTURE.exchangeDateDisplay} ·{' '}
                  {STUDENT_ASSIGNED_CHILD_FIXTURE.exchangeLocation}
                </p>
              </div>
            )}

            <p className="muted-note">
              Your Christmas Mom remains secret until gift exchange day. Only your own assigned
              child is shown here.
            </p>

            <div className="form-actions">
              <Button onClick={handleReplay} variant="secondary">
                Replay reveal
              </Button>
              <Button
                onClick={() => {
                  setIsUnwrapped(false);
                }}
                variant="ghost"
              >
                Wrap gift
              </Button>
              <Link className={buttonClassName({ variant: 'ghost' })} to="/dashboard">
                Back to dashboard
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

function AuthenticatedRevealGateContent() {
  const { profile } = useAuth();

  if (!profile) {
    return null;
  }

  const revealDisplay = formatUtcInEventTimezone(profile.revealAtUtc, profile.timezone);

  return (
    <>
      <header className="page-header">
        <p className="page-eyebrow">{profile.eventName}</p>
        <h1 className="page-heading">
          {profile.revealActivatedAt ? 'Your Christmas Child' : 'Reveal Locked Until Activation'}
        </h1>
      </header>

      <Card padding="lg" tone="forest">
        <StatePanel
          action={
            <Link className={buttonClassName({ variant: 'secondary' })} to="/dashboard">
              Back to dashboard
            </Link>
          }
          description={
            profile.revealActivatedAt
              ? 'Reveal activation is live. Individual assignment retrieval (`get_my_child`) will be enabled in Phase 08 once assignments are generated and locked.'
              : `The official reveal is configured for ${revealDisplay}. Your gift remains locked until the backend activates reveal.`
          }
          state={profile.revealActivatedAt ? 'success' : 'disabled'}
          title={
            profile.revealActivatedAt
              ? 'Gift reveal endpoint pending Phase 08'
              : 'Your gift is still wrapped'
          }
        />
      </Card>
    </>
  );
}

export function RevealPage() {
  const { status, profile } = useAuth();
  const santaMessage =
    status === 'authenticated' && profile?.revealActivatedAt
      ? 'Your Christmas Child is waiting!'
      : 'Your surprise is being prepared.';

  return (
    <StudentShell activeNav="reveal" santaMessage={santaMessage}>
      <PageContainer size="narrow">
        <div className="page-stack">
          <StudentAuthGuard unconfiguredFallback={<RevealPreviewContent />}>
            <AuthenticatedRevealGateContent />
          </StudentAuthGuard>
        </div>
      </PageContainer>
    </StudentShell>
  );
}
