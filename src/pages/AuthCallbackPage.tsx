import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageContainer, StudentShell } from '../components/layout';
import { Alert, Card, StatePanel, buttonClassName } from '../components/ui';
import { NON_PRODUCTION_FIXTURE_NOTICE } from '../fixtures/eventFixtures';
import { confirmEmailCorrectionToken } from '../lib/adminApi';
import { parseAuthCallbackParams } from '../lib/authCallbackParser';
import { useAuth } from '../lib/authContext';
import { getSupabaseClient, isSupabaseConfigured } from '../lib/supabaseClient';
import './pages.css';

type AuthCallbackState = 'verifying' | 'success' | 'expired' | 'failed';

export function AuthCallbackPage() {
  const configured = isSupabaseConfigured();
  const { refreshProfile } = useAuth();
  const [callbackState, setCallbackState] = useState<AuthCallbackState>('verifying');
  const [errorDetail, setErrorDetail] = useState<string | null>(null);

  useEffect(() => {
    const client = getSupabaseClient();
    const parsed = parseAuthCallbackParams(window.location.search, window.location.hash);

    if (!configured || !client) {
      return;
    }

    let active = true;

    async function completeCallback() {
      if (!client) {
        return;
      }

      if (parsed.kind === 'email_change_token') {
        const verified = await confirmEmailCorrectionToken(parsed.token);
        if (typeof window !== 'undefined' && typeof window.history.replaceState === 'function') {
          window.history.replaceState(null, '', `${window.location.pathname}#/auth/callback`);
        }
        if (active) {
          if (verified.ok) {
            setCallbackState('success');
          } else {
            setErrorDetail(verified.message ?? null);
            setCallbackState(verified.status === 'expired' ? 'expired' : 'failed');
          }
        }
        return;
      }

      if (parsed.kind === 'error') {
        if (active) {
          setErrorDetail(parsed.description);
          setCallbackState(parsed.isExpired ? 'expired' : 'failed');
        }
        return;
      }

      try {
        if (parsed.kind === 'pkce_code') {
          const { error } = await client.auth.exchangeCodeForSession(parsed.code);
          if (error) {
            const expired = error.message.toLowerCase().includes('expired');
            if (active) {
              setErrorDetail(error.message);
              setCallbackState(expired ? 'expired' : 'failed');
            }
            return;
          }
        } else if (parsed.kind === 'otp_token_hash') {
          const { error } = await client.auth.verifyOtp({
            token_hash: parsed.tokenHash,
            type: parsed.otpType,
          });
          if (error) {
            const expired = error.message.toLowerCase().includes('expired');
            if (active) {
              setErrorDetail(error.message);
              setCallbackState(expired ? 'expired' : 'failed');
            }
            return;
          }
        } else if (parsed.kind === 'implicit_tokens') {
          const { error } = await client.auth.setSession({
            access_token: parsed.accessToken,
            refresh_token: parsed.refreshToken,
          });
          if (error) {
            if (active) {
              setErrorDetail(error.message);
              setCallbackState('failed');
            }
            return;
          }
        } else {
          const { data } = await client.auth.getSession();
          if (!data.session) {
            if (active) {
              setCallbackState('expired');
            }
            return;
          }
        }

        const profile = await refreshProfile();
        if (!profile || !profile.emailVerified) {
          await client.auth.signOut();
          if (active) {
            setErrorDetail(
              'No verified student registration matched this sign-in link. Request a fresh link or contact an administrator.',
            );
            setCallbackState('failed');
          }
          return;
        }

        // Scrub single-use callback tokens/codes from URL while keeping HashRouter route intact
        if (typeof window !== 'undefined' && typeof window.history.replaceState === 'function') {
          window.history.replaceState(null, '', `${window.location.pathname}#/auth/callback`);
        }

        if (active) {
          setCallbackState('success');
        }
      } catch {
        if (active) {
          setCallbackState('failed');
        }
      }
    }

    void completeCallback();

    return () => {
      active = false;
    };
  }, [configured, refreshProfile]);

  return (
    <StudentShell santaMessage="Let's make sure it's really you.">
      <PageContainer size="narrow">
        <div className="page-stack">
          {!configured && (
            <div
              className="preview-toolbar"
              role="region"
              aria-label="Non-production state preview"
            >
              <span className="preview-toolbar-label">
                Non-production callback state preview (Supabase unconfigured)
              </span>
              <div
                className="preview-pill-group"
                role="group"
                aria-label="Authentication callback state"
              >
                {(
                  [
                    ['verifying', 'Verifying'],
                    ['success', 'Success'],
                    ['expired', 'Expired'],
                    ['failed', 'Failed'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    aria-pressed={callbackState === key}
                    className="preview-pill"
                    onClick={() => {
                      setCallbackState(key);
                    }}
                    type="button"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <header className="page-header">
            <p className="page-eyebrow">Authentication</p>
            <h1 className="page-heading">Completing Sign-In</h1>
          </header>

          <Card padding="lg" tone="forest">
            {callbackState === 'verifying' && (
              <StatePanel
                description="Checking your single-use sign-in token and confirming your verified registration."
                state="loading"
                title="Verifying your magic link"
              />
            )}

            {callbackState === 'success' && (
              <StatePanel
                action={
                  <Link className={buttonClassName({ variant: 'primary' })} to="/dashboard">
                    Continue to dashboard
                  </Link>
                }
                description="Your email is verified and your private student session is active."
                state="success"
                title="You're signed in"
              />
            )}

            {callbackState === 'expired' && (
              <StatePanel
                action={
                  <Link className={buttonClassName({ variant: 'primary' })} to="/register/status">
                    Request a fresh link
                  </Link>
                }
                description={
                  errorDetail ??
                  'This magic link has expired or was already used. Request a new single-use link to sign in.'
                }
                state="error"
                title="This sign-in link has expired"
              />
            )}

            {callbackState === 'failed' && (
              <StatePanel
                action={
                  <Link className={buttonClassName({ variant: 'secondary' })} to="/register/status">
                    Request a fresh link
                  </Link>
                }
                description={
                  errorDetail ??
                  'We could not complete sign-in from this link. Open the latest email from Christmas Child or request a fresh link.'
                }
                state="error"
                title="Sign-in could not be verified"
              />
            )}
          </Card>

          {!configured && (
            <Alert title="Non-production preview" tone="info">
              {NON_PRODUCTION_FIXTURE_NOTICE}
            </Alert>
          )}
        </div>
      </PageContainer>
    </StudentShell>
  );
}
