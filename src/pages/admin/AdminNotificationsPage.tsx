import { useCallback, useEffect, useState } from 'react';
import { AdminAuthGuard, AdminShell, PageContainer } from '../../components/layout';
import { Alert, Button, Card, StatePanel, StatusBadge } from '../../components/ui';
import {
  ADMIN_NOTIFICATIONS_FIXTURE,
  ADMIN_OVERVIEW_FIXTURE,
  NON_PRODUCTION_FIXTURE_NOTICE,
} from '../../fixtures/eventFixtures';
import {
  fetchAdminNotifications,
  fetchAdminOverview,
  retryAdminFailedNotifications,
  type AdminNotificationRow,
  type AdminOverviewData,
} from '../../lib/adminApi';
import '../pages.css';

type NotificationViewMode = 'data' | 'loading' | 'empty' | 'error';

const PAGE_SIZE = 10;
const PREVIEW_PAGE_SIZE = 5;

function AdminNotificationsPreview() {
  const [viewMode, setViewMode] = useState<NotificationViewMode>('data');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Sent' | 'Pending' | 'Failed'>('all');
  const [page, setPage] = useState(1);
  const [retriedIds, setRetriedIds] = useState<string[]>([]);

  const filteredDeliveries = ADMIN_NOTIFICATIONS_FIXTURE.filter(
    (item) => statusFilter === 'all' || item.status === statusFilter,
  );
  const totalPages = Math.max(1, Math.ceil(filteredDeliveries.length / PREVIEW_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filteredDeliveries.slice(
    (safePage - 1) * PREVIEW_PAGE_SIZE,
    safePage * PREVIEW_PAGE_SIZE,
  );

  return (
    <>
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
          Monitor registration confirmation and reveal notification delivery. Failed deliveries can
          be retried safely without duplicating logical notifications or rolling back reveal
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
            Only confirmation and reveal emails. Zero reminder campaigns and zero child details in
            email bodies.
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
                  Showing {(safePage - 1) * PREVIEW_PAGE_SIZE + 1}–
                  {Math.min(safePage * PREVIEW_PAGE_SIZE, filteredDeliveries.length)} of{' '}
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
    </>
  );
}

function LiveAdminNotifications() {
  const [statusFilter, setStatusFilter] = useState<'all' | 'sent' | 'queued' | 'failed'>('all');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<AdminNotificationRow[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [retryBanner, setRetryBanner] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [queueRes, overviewRes] = await Promise.all([
        fetchAdminNotifications({ statusFilter, page, pageSize: PAGE_SIZE }),
        fetchAdminOverview(),
      ]);
      setRows(queueRes.rows);
      setTotalCount(queueRes.totalCount);
      setOverview(overviewRes);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load notification outbox.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, page]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleRetry(notificationId?: string) {
    setRetryingId(notificationId ?? 'all');
    setRetryBanner(null);
    try {
      const res = await retryAdminFailedNotifications(notificationId);
      setRetryBanner({
        tone: 'success',
        text: `Requeued ${String(res.requeuedCount)} failed delivery item(s): ${String(res.delivery.sent)} sent, ${String(res.delivery.failed)} failed.`,
      });
      await loadData();
    } catch (err: unknown) {
      setRetryBanner({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Unable to retry failed deliveries.',
      });
    } finally {
      setRetryingId(null);
    }
  }

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  return (
    <>
      <header className="page-header">
        <p className="page-eyebrow">Admin · Email Outbox</p>
        <h1 className="page-heading">Notifications &amp; Delivery Status</h1>
        <p className="page-lead">
          Monitor registration confirmation and reveal notification delivery. Retry failed
          deliveries safely without duplicating logical notifications or rolling back reveal
          activation. No reminder emails are sent.
        </p>
      </header>

      {retryBanner && (
        <Alert
          onDismiss={() => {
            setRetryBanner(null);
          }}
          title={retryBanner.tone === 'success' ? 'Retry completed' : 'Retry failed'}
          tone={retryBanner.tone}
        >
          {retryBanner.text}
        </Alert>
      )}

      <section aria-label="Notification delivery summary" className="stats-grid">
        <Card eyebrow="Sent" padding="md" tone="forest">
          <p className="stat-value">{overview?.notificationsSent ?? 0}</p>
        </Card>
        <Card eyebrow="Pending" padding="md" tone="forest">
          <p className="stat-value">{overview?.notificationsPending ?? 0}</p>
        </Card>
        <Card eyebrow="Failed" padding="md" tone="forest">
          <p className="stat-value">{overview?.notificationsFailed ?? 0}</p>
        </Card>
        <Card eyebrow="Email Policy" padding="md" tone="elevated">
          <p className="muted-note">
            Only confirmation and reveal emails. Zero reminder campaigns and zero child details in
            email bodies.
          </p>
        </Card>
      </section>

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
                  setStatusFilter(e.target.value as 'all' | 'sent' | 'queued' | 'failed');
                  setPage(1);
                }}
                value={statusFilter}
              >
                <option value="all">All statuses</option>
                <option value="sent">Sent</option>
                <option value="queued">Queued</option>
                <option value="failed">Failed</option>
              </select>
            </div>

            <Button
              disabled={retryingId !== null || (overview?.notificationsFailed ?? 0) === 0}
              loading={retryingId === 'all'}
              onClick={() => void handleRetry()}
              size="sm"
              variant="secondary"
            >
              Retry all failed
            </Button>
          </div>

          {loading ? (
            <StatePanel
              description="Loading notification outbox and provider delivery receipts."
              state="loading"
              title="Loading notification queue"
            />
          ) : error ? (
            <StatePanel
              action={
                <Button onClick={() => void loadData()} size="sm" variant="secondary">
                  Retry
                </Button>
              }
              description={error}
              state="error"
              title="Unable to load notifications"
            />
          ) : rows.length === 0 ? (
            <StatePanel
              action={
                <Button
                  onClick={() => {
                    setStatusFilter('all');
                    setPage(1);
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
          ) : (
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
                      <th scope="col">Last Note</th>
                      <th scope="col">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.id}>
                        <td className="mono-cell">{row.regNo}</td>
                        <td>{row.fullName}</td>
                        <td>{row.recipientEmail}</td>
                        <td>{row.notificationType}</td>
                        <td>
                          <StatusBadge
                            label={row.deliveryState}
                            tone={
                              row.deliveryState === 'sent'
                                ? 'success'
                                : row.deliveryState === 'queued'
                                  ? 'warning'
                                  : 'error'
                            }
                          />
                        </td>
                        <td>{row.attempts}</td>
                        <td>{row.lastError ?? (row.sentAt ? 'Delivered' : 'Queued')}</td>
                        <td>
                          {row.deliveryState === 'failed' ? (
                            <Button
                              disabled={retryingId !== null}
                              loading={retryingId === row.id}
                              onClick={() => void handleRetry(row.id)}
                              size="sm"
                              variant="secondary"
                            >
                              Retry
                            </Button>
                          ) : (
                            <span className="muted-note">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="pagination-bar">
                <span className="pagination-info">
                  Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, totalCount)} of{' '}
                  {totalCount} deliveries (Page {page} of {totalPages})
                </span>
                <div className="pagination-actions">
                  <Button
                    disabled={page <= 1}
                    onClick={() => {
                      setPage((p) => Math.max(1, p - 1));
                    }}
                    size="sm"
                    variant="secondary"
                  >
                    Previous
                  </Button>
                  <Button
                    disabled={page >= totalPages}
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
    </>
  );
}

export function AdminNotificationsPage() {
  return (
    <AdminShell santaMessage="Every message must reach its destination.">
      <PageContainer size="wide">
        <div className="page-stack">
          <AdminAuthGuard unconfiguredFallback={<AdminNotificationsPreview />}>
            <LiveAdminNotifications />
          </AdminAuthGuard>
        </div>
      </PageContainer>
    </AdminShell>
  );
}
