import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PageContainer, StudentShell } from '../components/layout';
import { Alert, Button, Card, StatusBadge, buttonClassName } from '../components/ui';
import { NON_PRODUCTION_FIXTURE_NOTICE, STUDENT_SESSION_FIXTURE } from '../fixtures/eventFixtures';
import './pages.css';

export function RegistrationStatusPage() {
  const [cooldownSeconds, setCooldownSeconds] = useState<number>(
    STUDENT_SESSION_FIXTURE.resendCooldownSeconds,
  );
  const [resendMessage, setResendMessage] = useState<string | null>(null);

  function handleResend() {
    setCooldownSeconds(60);
    setResendMessage(
      `If an eligible registration matches ${STUDENT_SESSION_FIXTURE.maskedEmail}, a fresh verification link is on its way.`,
    );
  }

  return (
    <StudentShell activeNav="register" santaMessage="Check your inbox, my friend!">
      <PageContainer size="narrow">
        <div className="page-stack">
          <header className="page-header">
            <p className="page-eyebrow">Registration &amp; Verification</p>
            <h1 className="page-heading">Check Your Email</h1>
            <p className="page-lead">
              Your registration is recorded and locked. Open the verification link in your inbox to
              activate your private dashboard before the draw.
            </p>
          </header>

          {resendMessage && (
            <Alert
              onDismiss={() => {
                setResendMessage(null);
              }}
              title="Verification link requested"
              tone="success"
            >
              {resendMessage}
            </Alert>
          )}

          <Card
            eyebrow="Confirmation Summary"
            padding="lg"
            title={STUDENT_SESSION_FIXTURE.fullName}
            tone="forest"
          >
            <div className="page-stack">
              <div>
                <StatusBadge label="Registration locked" tone="accent" />
              </div>

              <dl className="detail-list">
                <div className="detail-item">
                  <dt className="detail-label">Registration Number</dt>
                  <dd className="detail-value detail-value-mono">
                    {STUDENT_SESSION_FIXTURE.regNo}
                  </dd>
                </div>
                <div className="detail-item">
                  <dt className="detail-label">Destination Email</dt>
                  <dd className="detail-value">{STUDENT_SESSION_FIXTURE.maskedEmail}</dd>
                </div>
                <div className="detail-item">
                  <dt className="detail-label">Link Expiry</dt>
                  <dd className="detail-value">
                    Expires in {STUDENT_SESSION_FIXTURE.verificationExpiresIn} (single use)
                  </dd>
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
                <Button disabled={cooldownSeconds > 0} onClick={handleResend} variant="primary">
                  {cooldownSeconds > 0
                    ? `Resend link in ${String(cooldownSeconds)}s`
                    : 'Resend verification link'}
                </Button>

                {cooldownSeconds > 0 && (
                  <Button
                    onClick={() => {
                      setCooldownSeconds(0);
                    }}
                    size="sm"
                    variant="secondary"
                  >
                    Simulate cooldown elapsed
                  </Button>
                )}

                <Link className={buttonClassName({ variant: 'ghost' })} to="/dashboard">
                  Go to dashboard
                </Link>
              </div>
            </div>
          </Card>

          <Alert title="Non-production preview" tone="info">
            {NON_PRODUCTION_FIXTURE_NOTICE}
          </Alert>
        </div>
      </PageContainer>
    </StudentShell>
  );
}
