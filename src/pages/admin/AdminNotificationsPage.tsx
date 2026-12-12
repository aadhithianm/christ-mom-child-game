import { useState } from 'react';
import { AdminShell, PageContainer } from '../../components/layout';
import { Alert, Button, Card, StatePanel, StatusBadge } from '../../components/ui';
import {
  ADMIN_NOTIFICATIONS_FIXTURE,
  ADMIN_OVERVIEW_FIXTURE,
  NON_PRODUCTION_FIXTURE_NOTICE,
} from '../../fixtures/eventFixtures';
import '../pages.css';

type NotificationViewMode = 'data' | 'loading' | 'empty' | 'error';

const PAGE_SIZE = 5;

export function AdminNotificationsPage() {
  const [viewMode, setViewMode] = useState<NotificationViewMode>('data');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Sent' | 'Pending' | 'Failed'>('all');
  const [page, setPage] = useState(1);
  const [retriedIds, setRetriedIds] = useState<string[]>([]);

  const filteredDeliveries = ADMIN_NOTIFICATIONS_FIXTURE.filter(
    (item) => statusFilter === 'all' || item.status === statusFilter,
  );
  const totalPages = Math.max(1, Math.ceil(filteredDeliveries.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filteredDeliveries.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <AdminShell santaMessage="Every message must reach its destination.">
      <PageContainer size="wide">
        <div className="page-stack">
          <div className="preview-toolbar" role="region" aria-label="Non-production state preview">
            <span className="preview-toolbar-label">Non-production delivery table preview</span>
            <div className="preview-pill-group" role="group" aria-label="Notifications table state">
              {(
                [
                  ['data', 'Fixture Rows'],
                  ['loading', 'Loading'],
                  ['empty', 'Empty'],
                  ['error', 'Error'],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  aria-pressed={viewMode === mode}
                  className="preview-pill"
                  onClick={() => {
                    setViewMode(mode);
                  }}
                  type="button"
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <header className="page-header">
            <p className="page-eyebrow">Admin · Email Outbox</p>
            <h1 className="page-heading">Notifications &amp; Delivery Status</h1>
            <p className="page-lead">
              Monitor registration confirmation and reveal notification delivery. Failed deliveries
              can be retried safely without duplicating logical notifications or rolling back reveal
              activation. No reminder emails are sent.
            </p>
          </header>

          <section aria-label="Notification delivery summary" className="stats-grid">
            <Card eyebrow="Sent" padding="md" tone="forest">
              <p className="stat-value">{ADMIN_OVERVIEW_FIXTURE.notificationsSent}</p>
            </Card>
            <Card eyebrow="Pending" padding="md" tone="forest">
              <p className="stat-value">{ADMIN_OVERVIEW_FIXTURE.notificationsPending}</p>
            </Card>
            <Card eyebrow="Failed" padding="md" tone="forest">
              <p className="stat-value">{ADMIN_OVERVIEW_FIXTURE.notificationsFailed}</p>
            </Card>
            <Card eyebrow="Email Policy" padding="md" tone="elevated">
              <p className="muted-note">
                Only confirmation and reveal emails. Zero reminder campaigns and zero child details
                in email bodies.
              </p>
            </Card>
          </section>

          {retriedIds.length > 0 && (
            <Alert
              onDismiss={() => {
                setRetriedIds([]);
              }}
              title="Idempotent retry queued"
              tone="success"
            >
              Queued {retriedIds.length} failed delivery attempt(s) for retry using the existing
              deduplicated outbox record.
            </Alert>
          )}

          <Card padding="md" tone="forest">
            <div className="page-stack">
              <div className="filter-bar">
                <div className="select-field">
                  <label className="select-label" htmlFor="delivery-status-filter">
                    Delivery status
                  </label>
                  <select
                    className="select-control"
                    id="delivery-status-filter"
                    onChange={(e) => {
                      setStatusFilter(e.target.value as 'all' | 'Sent' | 'Pending' | 'Failed');
                      setPage(1);
                    }}
                    value={statusFilter}
                  >
                    <option value="all">All statuses</option>
                    <option value="Sent">Sent</option>
                    <option value="Pending">Pending</option>
                    <option value="Failed">Failed</option>
                  </select>
                </div>

                <Button
                  onClick={() => {
                    const failed = ADMIN_NOTIFICATIONS_FIXTURE.filter(
                      (item) => item.status === 'Failed',
                    ).map((item) => item.id);
                    setRetriedIds(failed);
                  }}
                  size="sm"
                  variant="secondary"
                >
                  Retry all failed
                </Button>
              </div>

              {viewMode === 'loading' && (
                <StatePanel
                  description="Loading notification outbox and provider delivery receipts."
                  state="loading"
                  title="Loading notification queue"
                />
              )}

              {viewMode === 'error' && (
                <StatePanel
                  action={
                    <Button
                      onClick={() => {
                        setViewMode('data');
                      }}
                      size="sm"
                      variant="secondary"
                    >
                      Retry
                    </Button>
                  }
                  description="Could not retrieve notification delivery status from the outbox."
                  state="error"
                  title="Unable to load notifications"
                />
              )}

              {(viewMode === 'empty' || (viewMode === 'data' && pageRows.length === 0)) && (
                <StatePanel
                  action={
                    <Button
                      onClick={() => {
                        setViewMode('data');
                        setStatusFilter('all');
                      }}
                      size="sm"
                      variant="secondary"
                    >
                      Show all deliveries
                    </Button>
                  }
                  description="No notification records match the selected delivery filter."
                  state="empty"
                  title="No matching notifications"
                />
              )}

              {viewMode === 'data' && pageRows.length > 0 && (
                <>
                  <div className="table-scroll">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th scope="col">Reg. No.</th>
                          <th scope="col">Recipient</th>
                          <th scope="col">Email</th>
                          <th scope="col">Type</th>
                          <th scope="col">Status</th>
                          <th scope="col">Attempts</th>
                          <th scope="col">Provider ID</th>
                          <th scope="col">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pageRows.map((row) => {
                          const wasRetried = retriedIds.includes(row.id);
                          return (
                            <tr key={row.id}>
                              <td className="mono-cell">{row.regNo}</td>
                              <td>{row.studentName}</td>
                              <td>{row.recipientEmail}</td>
                              <td>{row.notificationType}</td>
                              <td>
                                <StatusBadge
                                  label={wasRetried ? 'Retry queued' : row.status}
                                  tone={
                                    row.status === 'Sent'
                                      ? 'success'
                                      : wasRetried || row.status === 'Pending'
                                        ? 'warning'
                                        : 'error'
                                  }
                                />
                              </td>
                              <td>{row.attempts}</td>
                              <td className="mono-cell">{row.providerMessageId ?? '—'}</td>
                              <td>
                                {row.status === 'Failed' && !wasRetried ? (
                                  <Button
                                    onClick={() => {
                                      setRetriedIds((prev) => [...prev, row.id]);
                                    }}
                                    size="sm"
                                    variant="secondary"
                                  >
                                    Retry
                                  </Button>
                                ) : (
                                  <span className="muted-note">{row.lastAttemptDisplay}</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="pagination-bar">
                    <span className="pagination-info">
                      Showing {(safePage - 1) * PAGE_SIZE + 1}–
                      {Math.min(safePage * PAGE_SIZE, filteredDeliveries.length)} of{' '}
                      {filteredDeliveries.length} deliveries (Page {safePage} of {totalPages})
                    </span>
                    <div className="pagination-actions">
                      <Button
                        disabled={safePage <= 1}
                        onClick={() => {
                          setPage((p) => Math.max(1, p - 1));
                        }}
                        size="sm"
                        variant="secondary"
                      >
                        Previous
                      </Button>
                      <Button
                        disabled={safePage >= totalPages}
                        onClick={() => {
                          setPage((p) => Math.min(totalPages, p + 1));
                        }}
                        size="sm"
                        variant="secondary"
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </Card>

          <Alert title="Non-production preview" tone="info">
            {NON_PRODUCTION_FIXTURE_NOTICE}
          </Alert>
        </div>
      </PageContainer>
    </AdminShell>
  );
}
