import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PageContainer, StudentShell } from '../components/layout';
import { Alert, Card, StatePanel, buttonClassName } from '../components/ui';
import { NON_PRODUCTION_FIXTURE_NOTICE } from '../fixtures/eventFixtures';
import './pages.css';

type AuthCallbackState = 'verifying' | 'success' | 'expired' | 'failed';

export function AuthCallbackPage() {
  const [callbackState, setCallbackState] = useState<AuthCallbackState>('verifying');

  return (
    <StudentShell santaMessage="Let's make sure it's really you.">
      <PageContainer size="narrow">
        <div className="page-stack">
          <div className="preview-toolbar" role="region" aria-label="Non-production state preview">
            <span className="preview-toolbar-label">Non-production callback state preview</span>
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
                description="Your email is verified and your private session is active."
                state="success"
                title="You're signed in"
              />
            )}

            {callbackState === 'expired' && (
              <StatePanel
                action={
                  <Link className={buttonClassName({ variant: 'primary' })} to="/register">
                    Request a fresh link
                  </Link>
                }
                description="This magic link has expired or was already used. Request a new single-use link to sign in."
                state="error"
                title="This sign-in link has expired"
              />
            )}

            {callbackState === 'failed' && (
              <StatePanel
                action={
                  <Link className={buttonClassName({ variant: 'secondary' })} to="/">
                    Back to Home
                  </Link>
                }
                description="We could not complete sign-in from this link. Open the latest email from Christmas Child or start again."
                state="error"
                title="Sign-in could not be verified"
              />
            )}
          </Card>

          <Alert title="Non-production preview" tone="info">
            {NON_PRODUCTION_FIXTURE_NOTICE}
          </Alert>
        </div>
      </PageContainer>
    </StudentShell>
  );
}
