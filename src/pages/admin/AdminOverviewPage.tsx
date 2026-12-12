import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AdminAuthGuard, AdminShell, PageContainer } from '../../components/layout';
import { Alert, Button, Card, StatePanel, StatusBadge, buttonClassName } from '../../components/ui';
import {
  ADMIN_OVERVIEW_FIXTURE,
  EVENT_CONFIG_FIXTURE,
  NON_PRODUCTION_FIXTURE_NOTICE,
} from '../../fixtures/eventFixtures';
import { fetchAdminOverview, type AdminOverviewData } from '../../lib/adminApi';
import { useAuth } from '../../lib/authContext';
import { formatUtcInEventTimezone } from '../../lib/registrationApi';
import '../pages.css';

function AdminOverviewPreview() {
  return (
    <>
      <header className="page-header">
        <p className="page-eyebrow">Operations Console</p>
        <h1 className="page-heading">{EVENT_CONFIG_FIXTURE.eventName}</h1>
        <p className="page-lead">
          Operational status across student registration, cycle lock, reveal schedule, and
          notification delivery. Individual pairing relationships are never visible in this console.
        </p>
      </header>

      <section aria-label="Registration metrics" className="stats-grid">
        <Card eyebrow="Eligible Seed Roster" padding="md" tone="forest">
          <p className="stat-value">{ADMIN_OVERVIEW_FIXTURE.eligibleCount}</p>
        </Card>
        <Card eyebrow="Registered" padding="md" tone="forest">
          <p className="stat-value">{ADMIN_OVERVIEW_FIXTURE.registeredCount}</p>
        </Card>
        <Card eyebrow="Verified" padding="md" tone="forest">
          <p className="stat-value">{ADMIN_OVERVIEW_FIXTURE.verifiedCount}</p>
        </Card>
        <Card eyebrow="Pending Verification" padding="md" tone="forest">
          <p className="stat-value">{ADMIN_OVERVIEW_FIXTURE.pendingVerificationCount}</p>
        </Card>
      </section>

      <section aria-label="Operational controls summary" className="admin-two-col">
        <Card
          eyebrow="Circular Draw"
          padding="md"
          title={ADMIN_OVERVIEW_FIXTURE.assignmentState}
          tone="elevated"
        >
          <div className="page-stack">
            <div>
              <StatusBadge label="Cycle Validated & Locked" tone="success" />
            </div>
            <p className="muted-note">
              Participant list is frozen and all draw invariants are verified. Pairing records stay
              hidden from administrators.
            </p>
            <div>
              <Link
                className={buttonClassName({ variant: 'secondary', size: 'sm' })}
                to="/admin/assignments"
              >
                Manage assignments
              </Link>
            </div>
          </div>
        </Card>

        <Card
          eyebrow="Reveal Schedule"
          padding="md"
          title={ADMIN_OVERVIEW_FIXTURE.revealState}
          tone="elevated"
        >
          <div className="page-stack">
            <div>
              <StatusBadge label={EVENT_CONFIG_FIXTURE.revealAtLocalDisplay} tone="accent" />
            </div>
            <p className="muted-note">
              UTC target: <span className="mono-cell">{EVENT_CONFIG_FIXTURE.revealAtUtc}</span> (
              {EVENT_CONFIG_FIXTURE.timezone}). Automatic and manual activation use the same
              idempotent backend operation.
            </p>
            <div>
              <Link
                className={buttonClassName({ variant: 'secondary', size: 'sm' })}
                to="/admin/reveal"
              >
                Configure reveal
              </Link>
            </div>
          </div>
        </Card>

        <Card eyebrow="Notification Delivery" padding="md" title="Outbox Summary" tone="elevated">
          <div className="page-stack">
            <dl className="detail-list">
              <div className="detail-item">
                <dt className="detail-label">Sent</dt>
                <dd className="detail-value">{ADMIN_OVERVIEW_FIXTURE.notificationsSent}</dd>
              </div>
              <div className="detail-item">
                <dt className="detail-label">Pending / Failed</dt>
                <dd className="detail-value">
                  {ADMIN_OVERVIEW_FIXTURE.notificationsPending} pending ·{' '}
                  {ADMIN_OVERVIEW_FIXTURE.notificationsFailed} failed
                </dd>
              </div>
            </dl>
            <div>
              <Link
                className={buttonClassName({ variant: 'secondary', size: 'sm' })}
                to="/admin/notifications"
              >
                Inspect delivery queue
              </Link>
            </div>
          </div>
        </Card>

        <Card eyebrow="Student Directory" padding="md" title="Roster & Audit" tone="elevated">
          <div className="page-stack">
            <p className="muted-note">
              Review eligibility, trigger verified email corrections, and inspect operational audit
              history.
            </p>
            <div className="form-actions">
              <Link
                className={buttonClassName({ variant: 'secondary', size: 'sm' })}
                to="/admin/students"
              >
                View students
              </Link>
              <Link className={buttonClassName({ variant: 'ghost', size: 'sm' })} to="/admin/audit">
                View audit log
              </Link>
            </div>
          </div>
        </Card>
      </section>

      <Alert title="Non-production admin fixture preview" tone="info">
        {NON_PRODUCTION_FIXTURE_NOTICE}
      </Alert>
    </>
  );
}

function LiveAdminOverview() {
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const overview = await fetchAdminOverview();
      setData(overview);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load admin overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <Card padding="lg" tone="forest">
        <StatePanel
          description="Fetching operational counts across student registrations and notification outbox."
          state="loading"
          title="Loading operations overview"
        />
      </Card>
    );
  }

  if (error || !data) {
    return (
      <Card padding="lg" tone="forest">
        <StatePanel
          action={
            <Button onClick={() => void load()} size="sm" variant="secondary">
              Retry
            </Button>
          }
          description={error ?? 'Unable to load operational overview.'}
          state="error"
          title="Could not load overview"
        />
      </Card>
    );
  }

  const assignmentStatus = data.assignmentsLocked
    ? 'Locked & Ready'
    : data.assignmentsGenerated
      ? 'Generated (Unlocked)'
      : data.participantsFrozen
        ? 'Roster Frozen'
        : 'Pending Freeze';

  const revealStatus = data.revealActivatedAt ? 'Reveal Active' : 'Scheduled / Standby';

  return (
    <>
      <header className="page-header">
        <div className="page-header-row">
          <div>
            <p className="page-eyebrow">Operations Console</p>
            <h1 className="page-heading">{data.eventName}</h1>
          </div>
          <Button
            onClick={() => {
              void signOut().then(() => {
                void navigate('/');
              });
            }}
            size="sm"
            variant="ghost"
          >
            Sign out
          </Button>
        </div>
        <p className="page-lead">
          Operational status across student registration, cycle lock, reveal schedule, and
          notification delivery. Individual pairing relationships are never visible in this console.
        </p>
      </header>

      <section aria-label="Registration metrics" className="stats-grid">
        <Card eyebrow="Eligible Seed Roster" padding="md" tone="forest">
          <p className="stat-value">{data.eligibleCount}</p>
        </Card>
        <Card eyebrow="Registered" padding="md" tone="forest">
          <p className="stat-value">{data.registeredCount}</p>
        </Card>
        <Card eyebrow="Verified" padding="md" tone="forest">
          <p className="stat-value">{data.verifiedCount}</p>
        </Card>
        <Card eyebrow="Pending Verification" padding="md" tone="forest">
          <p className="stat-value">{data.pendingVerificationCount}</p>
        </Card>
      </section>

      <section aria-label="Operational controls summary" className="admin-two-col">
        <Card eyebrow="Circular Draw" padding="md" title={assignmentStatus} tone="elevated">
          <div className="page-stack">
            <div>
              <StatusBadge
                label={data.assignmentsLocked ? 'Cycle Locked' : 'Preparation'}
                tone={data.assignmentsLocked ? 'success' : 'accent'}
              />
            </div>
            <p className="muted-note">
              Pairing records remain hidden from administrators at every stage.
            </p>
            <div>
              <Link
                className={buttonClassName({ variant: 'secondary', size: 'sm' })}
                to="/admin/assignments"
              >
                Manage assignments
              </Link>
            </div>
          </div>
        </Card>

        <Card eyebrow="Reveal Schedule" padding="md" title={revealStatus} tone="elevated">
          <div className="page-stack">
            <div>
              <StatusBadge
                label={formatUtcInEventTimezone(data.revealAtUtc, data.timezone)}
                tone="accent"
              />
            </div>
            <p className="muted-note">
              Event timezone: {data.timezone}. Automatic and manual activation invoke the same
              idempotent backend operation.
            </p>
            <div>
              <Link
                className={buttonClassName({ variant: 'secondary', size: 'sm' })}
                to="/admin/reveal"
              >
                Configure reveal
              </Link>
            </div>
          </div>
        </Card>

        <Card eyebrow="Notification Delivery" padding="md" title="Outbox Summary" tone="elevated">
          <div className="page-stack">
            <dl className="detail-list">
              <div className="detail-item">
                <dt className="detail-label">Sent</dt>
                <dd className="detail-value">{data.notificationsSent}</dd>
              </div>
              <div className="detail-item">
                <dt className="detail-label">Pending / Failed</dt>
                <dd className="detail-value">
                  {data.notificationsPending} pending · {data.notificationsFailed} failed
                </dd>
              </div>
            </dl>
            <div>
              <Link
                className={buttonClassName({ variant: 'secondary', size: 'sm' })}
                to="/admin/notifications"
              >
                Inspect delivery queue
              </Link>
            </div>
          </div>
        </Card>

        <Card eyebrow="Student Directory" padding="md" title="Roster & Audit" tone="elevated">
          <div className="page-stack">
            <p className="muted-note">
              Manage student eligibility, trigger verified email corrections, and inspect
              operational audit history.
            </p>
            <div className="form-actions">
              <Link
                className={buttonClassName({ variant: 'secondary', size: 'sm' })}
                to="/admin/students"
              >
                View students
              </Link>
              <Link className={buttonClassName({ variant: 'ghost', size: 'sm' })} to="/admin/audit">
                View audit log
              </Link>
            </div>
          </div>
        </Card>
      </section>
    </>
  );
}

export function AdminOverviewPage() {
  return (
    <AdminShell santaMessage="Let's make this Christmas wonderful.">
      <PageContainer size="wide">
        <div className="page-stack">
          <AdminAuthGuard unconfiguredFallback={<AdminOverviewPreview />}>
            <LiveAdminOverview />
          </AdminAuthGuard>
        </div>
      </PageContainer>
    </AdminShell>
  );
}
