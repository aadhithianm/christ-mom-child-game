import { Link } from 'react-router-dom';
import { AdminShell, PageContainer } from '../../components/layout';
import { Alert, Card, StatusBadge, buttonClassName } from '../../components/ui';
import {
  ADMIN_OVERVIEW_FIXTURE,
  EVENT_CONFIG_FIXTURE,
  NON_PRODUCTION_FIXTURE_NOTICE,
} from '../../fixtures/eventFixtures';
import '../pages.css';

export function AdminOverviewPage() {
  return (
    <AdminShell santaMessage="Let's make this Christmas wonderful.">
      <PageContainer size="wide">
        <div className="page-stack">
          <header className="page-header">
            <p className="page-eyebrow">Operations Console</p>
            <h1 className="page-heading">{EVENT_CONFIG_FIXTURE.eventName}</h1>
            <p className="page-lead">
              Operational status across student registration, cycle lock, reveal schedule, and
              notification delivery. Individual pairing relationships are never visible in this
              console.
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
                  Participant list is frozen and all draw invariants are verified. Pairing records
                  stay hidden from administrators.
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
                  UTC target: <span className="mono-cell">{EVENT_CONFIG_FIXTURE.revealAtUtc}</span>{' '}
                  ({EVENT_CONFIG_FIXTURE.timezone}). Automatic and manual activation use the same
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

            <Card
              eyebrow="Notification Delivery"
              padding="md"
              title="Outbox Summary"
              tone="elevated"
            >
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
                  Review eligibility, trigger verified email corrections, and inspect operational
                  audit history.
                </p>
                <div className="form-actions">
                  <Link
                    className={buttonClassName({ variant: 'secondary', size: 'sm' })}
                    to="/admin/students"
                  >
                    View students
                  </Link>
                  <Link
                    className={buttonClassName({ variant: 'ghost', size: 'sm' })}
                    to="/admin/audit"
                  >
                    View audit log
                  </Link>
                </div>
              </div>
            </Card>
          </section>

          <Alert title="Non-production admin fixture preview" tone="info">
            {NON_PRODUCTION_FIXTURE_NOTICE}
          </Alert>
        </div>
      </PageContainer>
    </AdminShell>
  );
}
