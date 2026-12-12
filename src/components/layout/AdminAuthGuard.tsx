import { useEffect, useState, type ReactNode, type SyntheticEvent } from 'react';
import { Link } from 'react-router-dom';
import { checkIsCurrentUserAdmin, sendAdminSignInLink } from '../../lib/adminApi';
import { useAuth } from '../../lib/authContext';
import { normalizeEmail } from '../../lib/registrationApi';
import { isSupabaseConfigured } from '../../lib/supabaseClient';
import { Alert, Button, Card, Input, StatePanel, buttonClassName } from '../ui';

export interface AdminAuthGuardProps {
  children: ReactNode;
  unconfiguredFallback?: ReactNode;
}

type AdminGateState = 'unconfigured' | 'checking' | 'unauthenticated' | 'forbidden' | 'authorized';

export function AdminAuthGuard({ children, unconfiguredFallback }: AdminAuthGuardProps) {
  const configured = isSupabaseConfigured();
  const { status, session, signOut } = useAuth();
  const [gateState, setGateState] = useState<AdminGateState>(
    configured ? 'checking' : 'unconfigured',
  );
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>(undefined);
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!configured) {
      setGateState('unconfigured');
      return;
    }

    if (status === 'loading') {
      setGateState('checking');
      return;
    }

    if (!session) {
      setGateState('unauthenticated');
      return;
    }

    let active = true;
    setGateState('checking');

    void checkIsCurrentUserAdmin()
      .then((isAdmin) => {
        if (active) {
          setGateState(isAdmin ? 'authorized' : 'forbidden');
        }
      })
      .catch(() => {
        if (active) {
          setGateState('forbidden');
        }
      });

    return () => {
      active = false;
    };
  }, [configured, status, session]);

  if (gateState === 'unconfigured') {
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
          description="Administrator backend is not configured in this environment."
          state="disabled"
          title="Admin console unavailable"
        />
      </Card>
    );
  }

  if (gateState === 'checking') {
    return (
      <Card padding="lg" tone="forest">
        <StatePanel
          description="Validating your server-side administrator role."
          state="loading"
          title="Checking administrator access"
        />
      </Card>
    );
  }

  if (gateState === 'authorized') {
    return <>{children}</>;
  }

  if (gateState === 'forbidden') {
    return (
      <Card padding="lg" tone="forest">
        <StatePanel
          action={
            <div className="form-actions">
              <Button
                onClick={() => {
                  void signOut();
                }}
                type="button"
                variant="secondary"
              >
                Sign out
              </Button>
              <Link className={buttonClassName({ variant: 'ghost' })} to="/">
                Back to Home
              </Link>
            </div>
          }
          description="Your current account does not hold event administrator privileges. Assignment and operational admin endpoints remain restricted."
          state="error"
          title="Administrator access denied"
        />
      </Card>
    );
  }

  async function handleAdminSignIn(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleaned = normalizeEmail(email);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setEmailError('Enter a valid administrator email address.');
      return;
    }

    setEmailError(undefined);
    setSending(true);
    const result = await sendAdminSignInLink(cleaned);
    setSending(false);
    setFeedback(result.message);
  }

  return (
    <div className="page-stack">
      {feedback && (
        <Alert
          onDismiss={() => {
            setFeedback(null);
          }}
          title="Sign-in link status"
          tone="success"
        >
          {feedback}
        </Alert>
      )}

      <Card
        eyebrow="Restricted Console"
        padding="lg"
        title="Administrator Sign-In Required"
        tone="forest"
      >
        <div className="page-stack">
          <p className="page-lead">
            Sign in with an authorized administrator email address. Role access is enforced on the
            server against the admin role table; assignment mappings are never visible here.
          </p>

          <form className="form-stack" noValidate onSubmit={(e) => void handleAdminSignIn(e)}>
            <Input
              autoComplete="email"
              error={emailError}
              label="Administrator email"
              name="adminEmail"
              onChange={(e) => {
                setEmail(e.target.value);
              }}
              placeholder="coordinator@campus.edu"
              required
              type="email"
              value={email}
            />
            <div className="form-actions">
              <Button disabled={sending} loading={sending} type="submit" variant="primary">
                Send admin sign-in link
              </Button>
              <Link className={buttonClassName({ variant: 'ghost' })} to="/">
                Back to student home
              </Link>
            </div>
          </form>
        </div>
      </Card>
    </div>
  );
}
