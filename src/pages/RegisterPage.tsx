import { useState, type SyntheticEvent } from 'react';
import { Link } from 'react-router-dom';
import { PageContainer, StudentShell } from '../components/layout';
import {
  Alert,
  Button,
  Card,
  Input,
  StatePanel,
  StatusBadge,
  buttonClassName,
} from '../components/ui';
import { NON_PRODUCTION_FIXTURE_NOTICE, STUDENT_SESSION_FIXTURE } from '../fixtures/eventFixtures';
import './pages.css';

type RegisterPreviewState = 'form' | 'loading' | 'success_locked' | 'error';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function RegisterPage() {
  const [previewState, setPreviewState] = useState<RegisterPreviewState>('form');
  const [regNo, setRegNo] = useState('');
  const [email, setEmail] = useState('');
  const [regNoError, setRegNoError] = useState<string | undefined>(undefined);
  const [emailError, setEmailError] = useState<string | undefined>(undefined);

  function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedRegNo = regNo.trim();
    const trimmedEmail = email.trim();

    let hasError = false;
    if (!trimmedRegNo) {
      setRegNoError('Enter your student registration number.');
      hasError = true;
    } else {
      setRegNoError(undefined);
    }

    if (!trimmedEmail || !EMAIL_PATTERN.test(trimmedEmail)) {
      setEmailError('Enter a valid email address for your verification link.');
      hasError = true;
    } else {
      setEmailError(undefined);
    }

    if (hasError) {
      return;
    }

    setPreviewState('success_locked');
  }

  return (
    <StudentShell activeNav="register" santaMessage="Let's get you on the nice list!">
      <PageContainer size="narrow">
        <div className="page-stack">
          <div className="preview-toolbar" role="region" aria-label="Non-production state preview">
            <span className="preview-toolbar-label">Non-production state preview</span>
            <div className="preview-pill-group" role="group" aria-label="Registration view state">
              {(
                [
                  ['form', 'Form'],
                  ['loading', 'Submitting'],
                  ['success_locked', 'Confirmed & Locked'],
                  ['error', 'Safe Error'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  aria-pressed={previewState === key}
                  className="preview-pill"
                  onClick={() => {
                    setPreviewState(key);
                  }}
                  type="button"
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <header className="page-header">
            <p className="page-eyebrow">Student Registration</p>
            <h1 className="page-heading">Join the Holiday Exchange</h1>
            <p className="page-lead">
              Only eligible students on the official event roster may register. Enter your
              registration number and email address—your name is matched from the official roster
              after verification.
            </p>
          </header>

          {previewState === 'error' && (
            <Alert
              action={
                <Button
                  onClick={() => {
                    setPreviewState('form');
                  }}
                  size="sm"
                  variant="secondary"
                >
                  Try again
                </Button>
              }
              title="Registration could not be completed"
              tone="error"
            >
              We could not match those details to an open registration. Confirm your registration
              number and email address, or contact an event coordinator for assistance.
            </Alert>
          )}

          {previewState === 'success_locked' ? (
            <Card
              eyebrow="Registration Confirmed"
              padding="lg"
              title={STUDENT_SESSION_FIXTURE.fullName}
              tone="forest"
            >
              <div className="page-stack">
                <div>
                  <StatusBadge label="Registration locked" tone="accent" />
                </div>
                <p className="page-lead">
                  Your registration is confirmed and locked. Registration number and email address
                  cannot be changed directly after confirmation. Your assigned Christmas Child stays
                  a secret until the official reveal.
                </p>
                <dl className="detail-list">
                  <div className="detail-item">
                    <dt className="detail-label">Registration Number</dt>
                    <dd className="detail-value detail-value-mono">
                      {regNo.trim() || STUDENT_SESSION_FIXTURE.regNo}
                    </dd>
                  </div>
                  <div className="detail-item">
                    <dt className="detail-label">Verification Email</dt>
                    <dd className="detail-value">
                      {email.trim() || STUDENT_SESSION_FIXTURE.maskedEmail}
                    </dd>
                  </div>
                </dl>
                <div className="form-actions">
                  <Link className={buttonClassName({ variant: 'primary' })} to="/register/status">
                    Check your email status
                  </Link>
                  <Button
                    onClick={() => {
                      setPreviewState('form');
                    }}
                    variant="ghost"
                  >
                    Reset preview
                  </Button>
                </div>
              </div>
            </Card>
          ) : (
            <Card padding="lg" tone="forest">
              {previewState === 'loading' ? (
                <StatePanel
                  action={
                    <Button
                      onClick={() => {
                        setPreviewState('form');
                      }}
                      size="sm"
                      variant="secondary"
                    >
                      Cancel preview
                    </Button>
                  }
                  description="Validating your registration claim and preparing your confirmation email."
                  state="loading"
                  title="Submitting your registration"
                />
              ) : (
                <form className="form-stack" noValidate onSubmit={handleSubmit}>
                  <Input
                    autoComplete="off"
                    error={regNoError}
                    hint="Use the exact registration number from your college ID."
                    label="Registration number"
                    monospace
                    name="regNo"
                    onChange={(e) => {
                      setRegNo(e.target.value);
                    }}
                    placeholder="e.g. 24CS042"
                    required
                    value={regNo}
                  />

                  <Input
                    autoComplete="email"
                    error={emailError}
                    hint="We will send a single-use verification and sign-in link to this address."
                    label="Email address"
                    name="email"
                    onChange={(e) => {
                      setEmail(e.target.value);
                    }}
                    placeholder="you@campus.edu"
                    required
                    type="email"
                    value={email}
                  />

                  <p className="muted-note">
                    Once confirmed, your registration number and email are locked for this event. If
                    you later need an email correction, an event administrator must verify the new
                    address.
                  </p>

                  <div className="form-actions">
                    <Button type="submit" variant="primary">
                      Register
                    </Button>
                    <Link className={buttonClassName({ variant: 'ghost' })} to="/register/status">
                      Preview email-sent status
                    </Link>
                  </div>
                </form>
              )}
            </Card>
          )}

          <Alert title="Non-production preview" tone="info">
            {NON_PRODUCTION_FIXTURE_NOTICE}
          </Alert>
        </div>
      </PageContainer>
    </StudentShell>
  );
}
