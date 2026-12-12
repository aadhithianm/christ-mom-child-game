import { useCallback, useEffect, useState } from 'react';
import { AdminAuthGuard, AdminShell, PageContainer } from '../../components/layout';
import { Alert, Button, Card, Input, StatePanel, StatusBadge } from '../../components/ui';
import {
  ADMIN_AUDIT_LOGS_FIXTURE,
  NON_PRODUCTION_FIXTURE_NOTICE,
  type AdminAuditRecord,
} from '../../fixtures/eventFixtures';
import { fetchAdminAuditLogs, type AdminAuditLogRow } from '../../lib/adminApi';
import '../pages.css';

type AuditViewMode = 'data' | 'loading' | 'empty' | 'error';

const PAGE_SIZE = 10;
const PREVIEW_PAGE_SIZE = 4;

const ACTION_OPTIONS: readonly string[] = [
  'ELIGIBILITY_UPDATED',
  'EMAIL_CORRECTION_REQUESTED',
  'EMAIL_CORRECTION_VERIFIED',
  'PARTICIPANTS_FROZEN',
  'ASSIGNMENTS_GENERATED',
  'ASSIGNMENTS_LOCKED',
  'REVEAL_SCHEDULED',
  'REVEAL_ACTIVATED',
];

function AdminAuditPreview() {
  const [viewMode, setViewMode] = useState<AuditViewMode>('data');
  const [dateFilter, setDateFilter] = useState('');
  const [actorFilter, setActorFilter] = useState('');
  const [actionFilter, setActionFilter] = useState<'all' | AdminAuditRecord['action']>('all');
  const [page, setPage] = useState(1);

  const normalizedActor = actorFilter.trim().toLowerCase();
  const filteredLogs = ADMIN_AUDIT_LOGS_FIXTURE.filter((entry) => {
    const matchesDate = !dateFilter || entry.dateKey === dateFilter;
    const matchesActor = !normalizedActor || entry.actor.toLowerCase().includes(normalizedActor);
    const matchesAction = actionFilter === 'all' || entry.action === actionFilter;
    return matchesDate && matchesActor && matchesAction;
  });

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / PREVIEW_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filteredLogs.slice(
    (safePage - 1) * PREVIEW_PAGE_SIZE,
    safePage * PREVIEW_PAGE_SIZE,
  );

  return (
    <>
      <div className="preview-toolbar" role="region" aria-label="Non-production state preview">
        <span className="preview-toolbar-label">Non-production audit log preview</span>
        <div className="preview-pill-group" role="group" aria-label="Audit table state">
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
        <p className="page-eyebrow">Admin · Audit Trail</p>
        <h1 className="page-heading">Operational Audit Log</h1>
        <p className="page-lead">
          Filter administrative changes by date, actor, and action. Operational logs never store or
          expose pairing relationships.
        </p>
      </header>

      <Card padding="md" tone="forest">
        <div className="page-stack">
          <div className="filter-bar">
            <Input
              label="Date"
              name="auditDate"
              onChange={(e) => {
                setDateFilter(e.target.value);
                setPage(1);
              }}
              type="date"
              value={dateFilter}
            />

            <div className="filter-grow">
              <Input
                label="Actor"
                name="auditActor"
                onChange={(e) => {
                  setActorFilter(e.target.value);
                  setPage(1);
                }}
                placeholder="Filter by coordinator email"
                value={actorFilter}
              />
            </div>

            <div className="select-field">
              <label className="select-label" htmlFor="audit-action-filter">
                Action
              </label>
              <select
                className="select-control"
                id="audit-action-filter"
                onChange={(e) => {
                  setActionFilter(e.target.value as 'all' | AdminAuditRecord['action']);
                  setPage(1);
                }}
                value={actionFilter}
              >
                <option value="all">All actions</option>
                {ACTION_OPTIONS.map((action) => (
                  <option key={action} value={action}>
                    {action}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {viewMode === 'loading' && (
            <StatePanel
              description="Loading operational audit history."
              state="loading"
              title="Loading audit log"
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
              description="Unable to load audit log records right now."
              state="error"
              title="Could not load audit trail"
            />
          )}

          {(viewMode === 'empty' || (viewMode === 'data' && pageRows.length === 0)) && (
            <StatePanel
              action={
                <Button
                  onClick={() => {
                    setViewMode('data');
                    setDateFilter('');
                    setActorFilter('');
                    setActionFilter('all');
                  }}
                  size="sm"
                  variant="secondary"
                >
                  Reset filters
                </Button>
              }
              description="No audit entries matched the selected date, actor, or action."
              state="empty"
              title="No audit records found"
            />
          )}

          {viewMode === 'data' && pageRows.length > 0 && (
            <>
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th scope="col">Timestamp</th>
                      <th scope="col">Actor</th>
                      <th scope="col">Action</th>
                      <th scope="col">Target</th>
                      <th scope="col">Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.map((entry) => (
                      <tr key={entry.id}>
                        <td className="mono-cell">{entry.timestampDisplay}</td>
                        <td>{entry.actor}</td>
                        <td>
                          <StatusBadge label={entry.action} tone="neutral" />
                        </td>
                        <td className="mono-cell">{entry.target}</td>
                        <td>{entry.summary}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="pagination-bar">
                <span className="pagination-info">
                  Showing {(safePage - 1) * PREVIEW_PAGE_SIZE + 1}–
                  {Math.min(safePage * PREVIEW_PAGE_SIZE, filteredLogs.length)} of{' '}
                  {filteredLogs.length} entries (Page {safePage} of {totalPages})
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

function LiveAdminAudit() {
  const [dateFilter, setDateFilter] = useState('');
  const [actorFilter, setActorFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [rows, setRows] = useState<AdminAuditLogRow[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminAuditLogs({
        date: dateFilter,
        actorQuery: actorFilter,
        actionFilter,
        page,
        pageSize: PAGE_SIZE,
      });
      setRows(res.rows);
      setTotalCount(res.totalCount);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load audit logs.');
    } finally {
      setLoading(false);
    }
  }, [dateFilter, actorFilter, actionFilter, page]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  return (
    <>
      <header className="page-header">
        <p className="page-eyebrow">Admin · Audit Trail</p>
        <h1 className="page-heading">Operational Audit Log</h1>
        <p className="page-lead">
          Filter administrative changes by date, actor, and action. Operational logs never store or
          expose pairing relationships.
        </p>
      </header>

      <Card padding="md" tone="forest">
        <div className="page-stack">
          <div className="filter-bar">
            <Input
              label="Date"
              name="auditDate"
              onChange={(e) => {
                setDateFilter(e.target.value);
                setPage(1);
              }}
              type="date"
              value={dateFilter}
            />

            <div className="filter-grow">
              <Input
                label="Actor"
                name="auditActor"
                onChange={(e) => {
                  setActorFilter(e.target.value);
                  setPage(1);
                }}
                placeholder="Filter by coordinator email"
                value={actorFilter}
              />
            </div>

            <div className="select-field">
              <label className="select-label" htmlFor="audit-action-filter">
                Action
              </label>
              <select
                className="select-control"
                id="audit-action-filter"
                onChange={(e) => {
                  setActionFilter(e.target.value);
                  setPage(1);
                }}
                value={actionFilter}
              >
                <option value="all">All actions</option>
                {ACTION_OPTIONS.map((action) => (
                  <option key={action} value={action}>
                    {action}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {loading ? (
            <StatePanel
              description="Loading operational audit history."
              state="loading"
              title="Loading audit log"
            />
          ) : error ? (
            <StatePanel
              action={
                <Button onClick={() => void loadLogs()} size="sm" variant="secondary">
                  Retry
                </Button>
              }
              description={error}
              state="error"
              title="Could not load audit trail"
            />
          ) : rows.length === 0 ? (
            <StatePanel
              action={
                <Button
                  onClick={() => {
                    setDateFilter('');
                    setActorFilter('');
                    setActionFilter('all');
                    setPage(1);
                  }}
                  size="sm"
                  variant="secondary"
                >
                  Reset filters
                </Button>
              }
              description="No audit entries matched the selected date, actor, or action."
              state="empty"
              title="No audit records found"
            />
          ) : (
            <>
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th scope="col">Timestamp (UTC)</th>
                      <th scope="col">Actor</th>
                      <th scope="col">Action</th>
                      <th scope="col">Target</th>
                      <th scope="col">Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((entry) => (
                      <tr key={entry.id}>
                        <td className="mono-cell">{entry.createdAt}</td>
                        <td>{entry.actorEmail}</td>
                        <td>
                          <StatusBadge label={entry.action} tone="neutral" />
                        </td>
                        <td className="mono-cell">{entry.targetLabel ?? entry.targetType}</td>
                        <td>
                          {entry.newValue ? JSON.stringify(entry.newValue) : entry.targetType}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="pagination-bar">
                <span className="pagination-info">
                  Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, totalCount)} of{' '}
                  {totalCount} entries (Page {page} of {totalPages})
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

export function AdminAuditPage() {
  return (
    <AdminShell>
      <PageContainer size="wide">
        <div className="page-stack">
          <AdminAuthGuard unconfiguredFallback={<AdminAuditPreview />}>
            <LiveAdminAudit />
          </AdminAuthGuard>
        </div>
      </PageContainer>
    </AdminShell>
  );
}
