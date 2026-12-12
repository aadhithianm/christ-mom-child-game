import { useEffect, useState, type SyntheticEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { PageContainer, StudentShell } from '../components/layout';
import { Alert, Button, Card, Input, StatusBadge, buttonClassName } from '../components/ui';
import {
  loadRegistrationConfirmation,
  maskEmail,
  normalizeEmail,
  requestMagicLinkResend,
  type RegistrationConfirmationSession,
} from '../lib/registrationApi';
import './pages.css';

interface LocationState {
  confirmation?: RegistrationConfirmationSession;
}

export function RegistrationStatusPage() {
  const location = useLocation();
  const routeConfirmation = (location.state as LocationState | null)?.confirmation;
  const [sessionConfirmation] = useState<RegistrationConfirmationSession | null>(
    () => routeConfirmation ?? loadRegistrationConfirmation(),
  );

  const [fallbackEmail, setFallbackEmail] = useState('');
  const [fallbackEmailError, setFallbackEmailError] = useState<string | undefined>(undefined);
  const [cooldownSeconds, setCooldownSeconds] = useState<number>(
    () => sessionConfirmation?.resendCooldownSeconds ?? 0,
  );
  const [submittingResend, setSubmittingResend] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'warning' | 'error';
    title: string;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (cooldownSeconds <= 0) {
      return;
    }

    const timer = window.setInterval(() => {
      setCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);

    return () => {
      window.clearInterval(timer);
    };
  }, [cooldownSeconds]);

  async function triggerResend(targetEmail: string) {
    setSubmittingResend(true);
    setFeedback(null);

    const result = await requestMagicLinkResend(targetEmail);
    setSubmittingResend(false);

    if (!result.ok) {
      if (result.kind === 'rate_limited' && result.retryAfterSeconds) {
        setCooldownSeconds(result.retryAfterSeconds);
      }
      setFeedback({
        tone: result.kind === 'rate_limited' ? 'warning' : 'error',
        title:
          result.kind === 'rate_limited' ? 'Please wait before resending' : 'Unable to send link',
        message: result.message,
      });
      return;
    }

    setCooldownSeconds(result.resendCooldownSeconds);
    setFeedback({
      tone: 'success',
      title: 'Verification link requested',
      message: `${result.message} Destination: ${maskEmail(targetEmail)}.`,
    });
  }

  function handleFallbackSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleaned = normalizeEmail(fallbackEmail);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setFallbackEmailError('Enter a valid email address.');
      return;
    }
    setFallbackEmailError(undefined);
    void triggerResend(cleaned);
  }

  return (
    <StudentShell activeNav="register" santaMessage="Check your inbox, my friend!">
      <PageContainer size="narrow">
        <div className="page-stack">
          <header className="page-header">
            <p className="page-eyebrow">Registration &amp; Verification</p>
            <h1 className="page-heading">Check Your Email</h1>
            <p className="page-lead">
              Your verification email contains a single-use magic link to sign in. Your Christmas
              Child remains hidden until the official reveal activates.
            </p>
          </header>

          {feedback && (
            <Alert
              onDismiss={() => {
                setFeedback(null);
              }}
              title={feedback.title}
              tone={feedback.tone}
            >
              {feedback.message}
            </Alert>
          )}

          {sessionConfirmation ? (
            <Card
              eyebrow="Confirmation Summary"
              padding="lg"
              title={sessionConfirmation.studentName}
              tone="forest"
            >
              <div className="page-stack">
                <div>
                  <StatusBadge label="Registration locked" tone="accent" />
                </div>

                <dl className="detail-list">
                  <div className="detail-item">
                    <dt className="detail-label">Registration Number</dt>
                    <dd className="detail-value detail-value-mono">{sessionConfirmation.regNo}</dd>
                  </div>
                  <div className="detail-item">
                    <dt className="detail-label">Destination Email</dt>
                    <dd className="detail-value">{sessionConfirmation.maskedEmail}</dd>
                  </div>
                  <div className="detail-item">
                    <dt className="detail-label">Link Expiry</dt>
                    <dd className="detail-value">Single-use magic link (check spam if delayed)</dd>
                  </div>
                  <div className="detail-item">
                    <dt className="detail-label">Child Assignment</dt>
                    <dd className="detail-value">Hidden until official reveal</dd>
                  </div>
                </dl>

                <p className="muted-note">
                  Registration details cannot be edited by students after confirmation. Need a
                  correction? Ask an event administrator to initiate verified email correction.
                </p>

                <div className="form-actions">
                  <Button
                    disabled={cooldownSeconds > 0 || submittingResend}
                    loading={submittingResend}
                    onClick={() => void triggerResend(sessionConfirmation.email)}
                    type="button"
                    variant="primary"
                  >
                    {cooldownSeconds > 0
                      ? `Resend link in ${String(cooldownSeconds)}s`
                      : 'Resend verification link'}
                  </Button>

                  <Link className={buttonClassName({ variant: 'ghost' })} to="/dashboard">
                    Go to dashboard
                  </Link>
                </div>
              </div>
            </Card>
          ) : (
            <Card
              eyebrow="Resend Sign-In Link"
              padding="lg"
              title="Already Registered?"
              tone="forest"
            >
              <form className="form-stack" noValidate onSubmit={handleFallbackSubmit}>
                <p className="muted-note">
                  Enter the email address you registered with to request a fresh single-use sign-in
                  link. For privacy, this form never discloses whether an address is on file.
                </p>

                <Input
                  autoComplete="email"
                  error={fallbackEmailError}
                  label="Registered email address"
                  name="email"
                  onChange={(e) => {
                    setFallbackEmail(e.target.value);
                  }}
                  placeholder="you@campus.edu"
                  required
                  type="email"
                  value={fallbackEmail}
                />

                <div className="form-actions">
                  <Button
                    disabled={cooldownSeconds > 0 || submittingResend}
                    loading={submittingResend}
                    type="submit"
                    variant="primary"
                  >
                    {cooldownSeconds > 0
                      ? `Resend link in ${String(cooldownSeconds)}s`
                      : 'Send sign-in link'}
                  </Button>
                  <Link className={buttonClassName({ variant: 'ghost' })} to="/register">
                    Back to registration
                  </Link>
                </div>
              </form>
            </Card>
          )}
        </div>
      </PageContainer>
    </StudentShell>
  );
}
