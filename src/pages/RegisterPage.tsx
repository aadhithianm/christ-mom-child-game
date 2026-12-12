import { useState, type SyntheticEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
import {
  submitStudentRegistration,
  validateRegistrationForm,
  type RegistrationConfirmationSession,
} from '../lib/registrationApi';
import './pages.css';

export function RegisterPage() {
  const navigate = useNavigate();
  const [regNo, setRegNo] = useState('');
  const [email, setEmail] = useState('');
  const [regNoError, setRegNoError] = useState<string | undefined>(undefined);
  const [emailError, setEmailError] = useState<string | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<RegistrationConfirmationSession | null>(null);

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    setServerError(null);

    const validation = validateRegistrationForm(regNo, email);
    setRegNoError(validation.errors.regNo);
    setEmailError(validation.errors.email);

    if (!validation.valid) {
      return;
    }

    setSubmitting(true);
    const result = await submitStudentRegistration({
      regNo: validation.regNo,
      email: validation.email,
    });
    setSubmitting(false);

    if (!result.ok) {
      setServerError(result.message);
      return;
    }

    setConfirmed(result.data);
  }

  return (
    <StudentShell activeNav="register" santaMessage="Let's get you on the nice list!">
      <PageContainer size="narrow">
        <div className="page-stack">
          <header className="page-header">
            <p className="page-eyebrow">Student Registration</p>
            <h1 className="page-heading">Join the Holiday Exchange</h1>
            <p className="page-lead">
              Only eligible students on the official event roster may register. Enter your
              registration number and email address—your verified name is matched automatically by
              the backend.
            </p>
          </header>

          {serverError && (
            <Alert
              onDismiss={() => {
                setServerError(null);
              }}
              title="Registration could not be completed"
              tone="error"
            >
              {serverError}
            </Alert>
          )}

          {confirmed ? (
            <Card
              eyebrow="Registration Confirmed"
              padding="lg"
              title={confirmed.studentName}
              tone="forest"
            >
              <div className="page-stack">
                <div>
                  <StatusBadge label="Registration locked" tone="accent" />
                </div>

                <p className="page-lead">
                  Your registration is confirmed and locked. Registration number and email address
                  cannot be changed after confirmation. Your assigned Christmas Child remains hidden
                  until the official reveal.
                </p>

                {!confirmed.emailDispatched && (
                  <Alert title="Confirmation recorded — email retry available" tone="warning">
                    Your registration is safely locked, though immediate email delivery reported a
                    temporary issue. Open the email status page to resend your verification link.
                  </Alert>
                )}

                <dl className="detail-list">
                  <div className="detail-item">
                    <dt className="detail-label">Registration Number</dt>
                    <dd className="detail-value detail-value-mono">{confirmed.regNo}</dd>
                  </div>
                  <div className="detail-item">
                    <dt className="detail-label">Verification Email</dt>
                    <dd className="detail-value">{confirmed.maskedEmail}</dd>
                  </div>
                </dl>

                <div className="form-actions">
                  <Button
                    onClick={() => {
                      void navigate('/register/status', { state: { confirmation: confirmed } });
                    }}
                    type="button"
                    variant="primary"
                  >
                    Check your email status
                  </Button>
                  <Link className={buttonClassName({ variant: 'secondary' })} to="/dashboard">
                    Go to dashboard
                  </Link>
                </div>
              </div>
            </Card>
          ) : (
            <Card padding="lg" tone="forest">
              {submitting ? (
                <StatePanel
                  description="Validating your registration claim and preparing your confirmation email."
                  state="loading"
                  title="Submitting your registration"
                />
              ) : (
                <form className="form-stack" noValidate onSubmit={(e) => void handleSubmit(e)}>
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
                    placeholder="e.g. 26PCA001"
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
                      Already registered? Resend link
                    </Link>
                  </div>
                </form>
              )}
            </Card>
          )}
        </div>
      </PageContainer>
    </StudentShell>
  );
}
