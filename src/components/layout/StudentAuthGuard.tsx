import { useState, type ReactNode, type SyntheticEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../lib/authContext';
import { normalizeEmail, requestMagicLinkResend } from '../../lib/registrationApi';
import { Alert, Button, Card, Input, StatePanel, buttonClassName } from '../ui';

export interface StudentAuthGuardProps {
  children: ReactNode;
  unconfiguredFallback?: ReactNode;
}

export function StudentAuthGuard({ children, unconfiguredFallback }: StudentAuthGuardProps) {
  const { status, signOut } = useAuth();
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>(undefined);
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'warning' | 'error';
    message: string;
  } | null>(null);

  if (status === 'unconfigured') {
    if (unconfiguredFallback) {
      return <>{unconfiguredFallback}</>;
    }
    return (
      <Card padding="lg" tone="forest">
        <StatePanel
          action={
            <Link className={buttonClassName({ variant: 'primary' })} to="/">
              Back to Home
            </Link>
          }
          description="Authentication backend is not configured in this environment."
          state="disabled"
          title="Authentication unavailable"
        />
      </Card>
    );
  }

  if (status === 'loading') {
    return (
      <Card padding="lg" tone="forest">
        <StatePanel
          description="Checking your single-use sign-in session and verified student record."
          state="loading"
          title="Verifying your session"
        />
      </Card>
    );
  }

  if (status === 'authenticated') {
    return <>{children}</>;
  }

  async function handleSignInRequest(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleaned = normalizeEmail(email);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setEmailError('Enter a valid email address.');
      return;
    }

    setEmailError(undefined);
    setSending(true);
    setFeedback(null);
    const result = await requestMagicLinkResend(cleaned);
    setSending(false);

    if (!result.ok) {
      setFeedback({
        tone: result.kind === 'rate_limited' ? 'warning' : 'error',
        message: result.message,
      });
      return;
    }

    setFeedback({
      tone: 'success',
      message: result.message,
    });
  }

  return (
    <div className="page-stack">
      {feedback && (
        <Alert
          onDismiss={() => {
            setFeedback(null);
          }}
          title="Sign-in link status"
          tone={feedback.tone}
        >
          {feedback.message}
        </Alert>
      )}

      <Card
        eyebrow="Private Student Access"
        padding="lg"
        title={
          status === 'unverified' ? 'Email Verification Required' : 'Sign In to View Your Status'
        }
        tone="forest"
      >
        <div className="page-stack">
          <p className="page-lead">
            {status === 'unverified'
              ? 'Your sign-in session does not yet match a verified student registration. Open the latest verification link in your inbox or sign out and request a fresh link.'
              : 'This dashboard is private to verified Christmas Child participants. Enter your registered email address to receive a single-use magic link.'}
          </p>

          <form className="form-stack" noValidate onSubmit={(e) => void handleSignInRequest(e)}>
            <Input
              autoComplete="email"
              error={emailError}
              label="Registered email address"
              name="email"
              onChange={(e) => {
                setEmail(e.target.value);
              }}
              placeholder="you@campus.edu"
              required
              type="email"
              value={email}
            />

            <div className="form-actions">
              <Button disabled={sending} loading={sending} type="submit" variant="primary">
                Send sign-in link
              </Button>
              <Link className={buttonClassName({ variant: 'secondary' })} to="/register">
                New student? Register
              </Link>
              {status === 'unverified' && (
                <Button
                  onClick={() => {
                    void signOut();
                  }}
                  type="button"
                  variant="ghost"
                >
                  Sign out
                </Button>
              )}
            </div>
          </form>
        </div>
      </Card>
    </div>
  );
}
