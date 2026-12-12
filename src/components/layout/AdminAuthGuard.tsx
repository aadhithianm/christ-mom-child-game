import { useEffect, useState, type ReactNode, type SyntheticEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  checkIsCurrentUserAdmin,
  sendAdminSignInLink,
  signInAdminWithPassword,
} from '../../lib/adminApi';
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
  const { status, session, refreshProfile, signOut } = useAuth();
  const [gateState, setGateState] = useState<AdminGateState>(
    configured ? 'checking' : 'unconfigured',
  );

  // Username/password state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | undefined>(undefined);
  const [signingIn, setSigningIn] = useState(false);

  // Magic-link state
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>(undefined);
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null,
  );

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

  async function handlePasswordSignIn(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedId = identifier.trim();
    if (!trimmedId || !password) {
      setPasswordError('Enter both administrator username or email and password.');
      return;
    }

    setPasswordError(undefined);
    setFeedback(null);
    setSigningIn(true);
    const result = await signInAdminWithPassword(trimmedId, password);
    setSigningIn(false);

    if (!result.ok) {
      setFeedback({ tone: 'error', text: result.message });
      return;
    }

    await refreshProfile();
  }

  async function handleMagicLinkSignIn(event: SyntheticEvent<HTMLFormElement>) {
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
    setFeedback({ tone: 'success', text: result.message });
  }

  return (
    <div className="page-stack">
      {feedback && (
        <Alert
          onDismiss={() => {
            setFeedback(null);
          }}
          title={feedback.tone === 'error' ? 'Sign-in failed' : 'Sign-in link status'}
          tone={feedback.tone}
        >
          {feedback.text}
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
            Sign in with your administrator credentials or an authorized coordinator email link.
            Role access is enforced on the server against the admin role table; assignment mappings
            are never visible here.
          </p>

          <form className="form-stack" noValidate onSubmit={(e) => void handlePasswordSignIn(e)}>
            <Input
              autoComplete="username"
              error={passwordError}
              hint="Enter your coordinator username (e.g. iamsanta) or full administrator email."
              label="Administrator username or email"
              name="adminIdentifier"
              onChange={(e) => {
                setIdentifier(e.target.value);
              }}
              placeholder="iamsanta"
              required
              type="text"
              value={identifier}
            />
            <Input
              autoComplete="current-password"
              label="Administrator password"
              name="adminPassword"
              onChange={(e) => {
                setPassword(e.target.value);
              }}
              required
              type="password"
              value={password}
            />
            <div className="form-actions">
              <Button disabled={signingIn} loading={signingIn} type="submit" variant="primary">
                Sign in with password
              </Button>
              <Link className={buttonClassName({ variant: 'ghost' })} to="/">
                Back to student home
              </Link>
            </div>
          </form>

          <hr style={{ border: 0, borderTop: '1px solid rgba(214, 173, 96, 0.22)' }} />

          <form className="form-stack" noValidate onSubmit={(e) => void handleMagicLinkSignIn(e)}>
            <Input
              autoComplete="email"
              error={emailError}
              hint="Prefer a single-use magic link? Enter an authorized administrator email address."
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
              <Button disabled={sending} loading={sending} type="submit" variant="secondary">
                Send admin sign-in link
              </Button>
            </div>
          </form>
        </div>
      </Card>
    </div>
  );
}
