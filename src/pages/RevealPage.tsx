import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageContainer, StudentAuthGuard, StudentShell } from '../components/layout';
import { Alert, Button, Card, StatePanel, StatusBadge, buttonClassName } from '../components/ui';
import { GiftRevealScene } from '../components/world';
import {
  EVENT_CONFIG_FIXTURE,
  NON_PRODUCTION_FIXTURE_NOTICE,
  STUDENT_ASSIGNED_CHILD_FIXTURE,
} from '../fixtures/eventFixtures';
import { useAuth } from '../lib/authContext';
import { formatUtcInEventTimezone } from '../lib/registrationApi';
import { fetchMyAssignedChild, type AssignedChildResult } from '../lib/studentApi';
import './pages.css';

type RevealPreviewMode = 'locked' | 'ready';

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
              <div key={replayNonce}>
                <GiftRevealScene
                  childName={STUDENT_ASSIGNED_CHILD_FIXTURE.childName}
                  childRegNo={STUDENT_ASSIGNED_CHILD_FIXTURE.childRegNo}
                  exchangeNote={`Exchange: ${STUDENT_ASSIGNED_CHILD_FIXTURE.exchangeDateDisplay} · ${STUDENT_ASSIGNED_CHILD_FIXTURE.exchangeLocation}`}
                />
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

function AuthenticatedRevealContent() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [childResult, setChildResult] = useState<AssignedChildResult | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);

    void fetchMyAssignedChild()
      .then((res) => {
        if (active) {
          setChildResult(res);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setChildResult(null);
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [profile?.revealActivatedAt]);

  if (!profile) {
    return null;
  }

  const revealDisplay = formatUtcInEventTimezone(profile.revealAtUtc, profile.timezone);

  return (
    <>
      <header className="page-header">
        <p className="page-eyebrow">{profile.eventName}</p>
        <h1 className="page-heading">
          {childResult ? 'Your Christmas Child' : 'Reveal Locked Until Activation'}
        </h1>
      </header>

      {loading ? (
        <Card padding="lg" tone="forest">
          <StatePanel
            description="Checking reveal activation and retrieving your private assignment."
            state="loading"
            title="Preparing your gift"
          />
        </Card>
      ) : !childResult ? (
        <Card padding="lg" tone="forest">
          <StatePanel
            action={
              <Link className={buttonClassName({ variant: 'secondary' })} to="/dashboard">
                Back to dashboard
              </Link>
            }
            description={`The official reveal is scheduled for ${revealDisplay}. Your gift remains locked until the backend activates reveal.`}
            state="disabled"
            title="Your gift is still wrapped"
          />
        </Card>
      ) : (
        <Card padding="lg" tone="forest">
          <div className="page-stack">
            <div>
              <StatusBadge label="Official Reveal Active" tone="success" />
            </div>

            <GiftRevealScene
              childName={childResult.childName}
              childRegNo={childResult.childRegNo}
              exchangeNote={`Revealed ${formatUtcInEventTimezone(childResult.revealActivatedAt, childResult.timezone)}`}
            />

            <p className="muted-note">
              You see only your own assigned Christmas Child. Your Christmas Mom remains secret
              until the official gift exchange.
            </p>

            <div className="form-actions">
              <Link className={buttonClassName({ variant: 'ghost' })} to="/dashboard">
                Back to dashboard
              </Link>
            </div>
          </div>
        </Card>
      )}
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
            <AuthenticatedRevealContent />
          </StudentAuthGuard>
        </div>
      </PageContainer>
    </StudentShell>
  );
}
