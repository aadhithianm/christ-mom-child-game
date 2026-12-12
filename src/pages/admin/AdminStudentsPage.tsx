import { useCallback, useEffect, useState, type SyntheticEvent } from 'react';
import { AdminAuthGuard, AdminShell, PageContainer } from '../../components/layout';
import { Alert, Button, Card, Input, StatePanel, StatusBadge } from '../../components/ui';
import {
  ADMIN_STUDENTS_FIXTURE,
  NON_PRODUCTION_FIXTURE_NOTICE,
  type AdminStudentRecord,
} from '../../fixtures/eventFixtures';
import {
  fetchAdminStudents,
  requestAdminEmailCorrection,
  updateStudentEligibility,
  type AdminStudentRow,
} from '../../lib/adminApi';
import '../pages.css';

type TableViewMode = 'data' | 'loading' | 'empty' | 'error';

const PAGE_SIZE = 10;
const PREVIEW_PAGE_SIZE = 5;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function AdminStudentsPreview() {
  const [viewMode, setViewMode] = useState<TableViewMode>('data');
  const [searchQuery, setSearchQuery] = useState('');
  const [verificationFilter, setVerificationFilter] = useState<
    'all' | 'Verified' | 'Pending' | 'Not started'
  >('all');
  const [page, setPage] = useState(1);

  const [selectedStudent, setSelectedStudent] = useState<AdminStudentRecord | null>(null);
  const [newEmail, setNewEmail] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>(undefined);
  const [correctionNotice, setCorrectionNotice] = useState<string | null>(null);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredStudents = ADMIN_STUDENTS_FIXTURE.filter((student) => {
    const matchesFilter =
      verificationFilter === 'all' || student.verificationStatus === verificationFilter;
    if (!matchesFilter) {
      return false;
    }
    if (!normalizedQuery) {
      return true;
    }
    return (
      student.regNo.toLowerCase().includes(normalizedQuery) ||
      student.fullName.toLowerCase().includes(normalizedQuery) ||
      (student.email ?? '').toLowerCase().includes(normalizedQuery)
    );
  });

  const totalPages = Math.max(1, Math.ceil(filteredStudents.length / PREVIEW_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filteredStudents.slice(
    (safePage - 1) * PREVIEW_PAGE_SIZE,
    safePage * PREVIEW_PAGE_SIZE,
  );

  function handleCorrectionSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedStudent) {
      return;
    }

    const trimmed = newEmail.trim();
    if (!trimmed || !EMAIL_PATTERN.test(trimmed)) {
      setEmailError('Enter a valid replacement email address.');
      return;
    }

    setEmailError(undefined);
    setCorrectionNotice(
      `Pending verification queued for ${selectedStudent.regNo} (${trimmed}). Existing verified email remains authoritative until verified, and an audit record is written.`,
    );
    setSelectedStudent(null);
    setNewEmail('');
  }

  return (
    <>
      <div className="preview-toolbar" role="region" aria-label="Table state preview">
        <span className="preview-toolbar-label">Non-production table state preview</span>
        <div className="preview-pill-group" role="group" aria-label="Student table state">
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
        <p className="page-eyebrow">Admin · Student Roster</p>
        <h1 className="page-heading">Students &amp; Registrations</h1>
        <p className="page-lead">
          Search seed eligibility, registration claims, and email verification status. Email
          corrections stay pending until verified and preserve the student&apos;s stable identity.
        </p>
      </header>

      {correctionNotice && (
        <Alert
          onDismiss={() => {
            setCorrectionNotice(null);
          }}
          title="Email correction queued"
          tone="success"
        >
          {correctionNotice}
        </Alert>
      )}

      {selectedStudent && (
        <Card
          eyebrow="Verified Email Correction"
          padding="md"
          subtitle={`Current email: ${selectedStudent.email ?? 'None registered'} · Stable student ID: ${selectedStudent.id}`}
          title={`Update email for ${selectedStudent.fullName} (${selectedStudent.regNo})`}
          tone="elevated"
        >
          <form className="form-stack" noValidate onSubmit={handleCorrectionSubmit}>
            <Input
              error={emailError}
              hint="The replacement email is stored as pending and receives a verification link. The previous email stays active until verification completes."
              label="New email address"
              name="pendingEmail"
              onChange={(e) => {
                setNewEmail(e.target.value);
              }}
              placeholder="updated.address@campus.edu"
              type="email"
              value={newEmail}
            />
            <div className="form-actions">
              <Button type="submit" variant="primary">
                Send verification &amp; log audit
              </Button>
              <Button
                onClick={() => {
                  setSelectedStudent(null);
                  setEmailError(undefined);
                }}
                variant="ghost"
              >
                Cancel
              </Button>
            </div>
          </form>
        </Card>
      )}

      <Card padding="md" tone="forest">
        <div className="page-stack">
          <div className="filter-bar">
            <div className="filter-grow">
              <Input
                label="Search students"
                name="studentSearch"
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Registration number, name, or email"
                value={searchQuery}
              />
            </div>

            <div className="select-field">
              <label className="select-label" htmlFor="verification-filter">
                Verification status
              </label>
              <select
                className="select-control"
                id="verification-filter"
                onChange={(e) => {
                  setVerificationFilter(
                    e.target.value as 'all' | 'Verified' | 'Pending' | 'Not started',
                  );
                  setPage(1);
                }}
                value={verificationFilter}
              >
                <option value="all">All statuses</option>
                <option value="Verified">Verified</option>
                <option value="Pending">Pending</option>
                <option value="Not started">Not started</option>
              </select>
            </div>
          </div>

          {viewMode === 'loading' && (
            <StatePanel
              description="Loading student roster and registration verification status."
              state="loading"
              title="Fetching student registrations"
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
              description="Unable to load student records right now. Check administrator session permissions and try again."
              state="error"
              title="Could not load student directory"
            />
          )}

          {(viewMode === 'empty' || (viewMode === 'data' && pageRows.length === 0)) && (
            <StatePanel
              action={
                <Button
                  onClick={() => {
                    setViewMode('data');
                    setSearchQuery('');
                    setVerificationFilter('all');
                  }}
                  size="sm"
                  variant="secondary"
                >
                  Clear filters
                </Button>
              }
              description="No student records matched your current search or filter."
              state="empty"
              title="No matching students"
            />
          )}

          {viewMode === 'data' && pageRows.length > 0 && (
            <>
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th scope="col">Reg. No.</th>
                      <th scope="col">Name</th>
                      <th scope="col">Email</th>
                      <th scope="col">Eligibility</th>
                      <th scope="col">Registration</th>
                      <th scope="col">Verification</th>
                      <th scope="col">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.map((student) => (
                      <tr key={student.id}>
                        <td className="mono-cell">{student.regNo}</td>
                        <td>{student.fullName}</td>
                        <td>
                          {student.email ?? '—'}
                          {student.pendingEmail ? (
                            <div className="muted-note">Pending: {student.pendingEmail}</div>
                          ) : null}
                        </td>
                        <td>
                          <StatusBadge
                            label={student.isEligible ? 'Eligible' : 'Ineligible'}
                            tone={student.isEligible ? 'success' : 'neutral'}
                          />
                        </td>
                        <td>
                          <StatusBadge
                            label={student.registrationStatus}
                            tone={
                              student.registrationStatus === 'Registered' ? 'accent' : 'neutral'
                            }
                          />
                        </td>
                        <td>
                          <StatusBadge
                            label={student.verificationStatus}
                            tone={
                              student.verificationStatus === 'Verified'
                                ? 'success'
                                : student.verificationStatus === 'Pending'
                                  ? 'warning'
                                  : 'neutral'
                            }
                          />
                        </td>
                        <td>
                          {student.registrationStatus === 'Registered' ? (
                            <Button
                              onClick={() => {
                                setSelectedStudent(student);
                                setNewEmail('');
                                setEmailError(undefined);
                              }}
                              size="sm"
                              variant="secondary"
                            >
                              Correct email
                            </Button>
                          ) : (
                            <span className="muted-note">Not claimed</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="pagination-bar">
                <span className="pagination-info">
                  Showing {(safePage - 1) * PREVIEW_PAGE_SIZE + 1}–
                  {Math.min(safePage * PREVIEW_PAGE_SIZE, filteredStudents.length)} of{' '}
                  {filteredStudents.length} students (Page {safePage} of {totalPages})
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

function LiveAdminStudents() {
  const [searchQuery, setSearchQuery] = useState('');
  const [verificationFilter, setVerificationFilter] = useState<
    'all' | 'verified' | 'pending' | 'not_registered'
  >('all');
  const [page, setPage] = useState(1);

  const [rows, setRows] = useState<AdminStudentRow[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedStudent, setSelectedStudent] = useState<AdminStudentRow | null>(null);
  const [newEmail, setNewEmail] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>(undefined);
  const [submittingCorrection, setSubmittingCorrection] = useState(false);
  const [updatingEligibilityId, setUpdatingEligibilityId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchAdminStudents({
        search: searchQuery,
        verificationFilter,
        page,
        pageSize: PAGE_SIZE,
      });
      setRows(result.rows);
      setTotalCount(result.totalCount);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load student roster.');
    } finally {
      setLoading(false);
    }
  }, [searchQuery, verificationFilter, page]);

  useEffect(() => {
    void loadStudents();
  }, [loadStudents]);

  async function handleToggleEligibility(student: AdminStudentRow) {
    setUpdatingEligibilityId(student.studentId);
    setBanner(null);
    try {
      await updateStudentEligibility(student.studentId, !student.isEligible);
      setBanner({
        tone: 'success',
        text: `Updated ${student.regNo} eligibility to ${!student.isEligible ? 'Eligible' : 'Ineligible'} and recorded an audit entry.`,
      });
      await loadStudents();
    } catch (err: unknown) {
      setBanner({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Unable to update student eligibility.',
      });
    } finally {
      setUpdatingEligibilityId(null);
    }
  }

  async function handleCorrectionSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedStudent) {
      return;
    }

    const trimmed = newEmail.trim();
    if (!trimmed || !EMAIL_PATTERN.test(trimmed)) {
      setEmailError('Enter a valid replacement email address.');
      return;
    }

    setEmailError(undefined);
    setSubmittingCorrection(true);
    setBanner(null);
    try {
      const result = await requestAdminEmailCorrection({
        studentId: selectedStudent.studentId,
        newEmail: trimmed,
      });
      setBanner({
        tone: 'success',
        text: `Pending email verification queued for ${result.regNo} (${result.pendingEmail}). The existing email stays active until verified.`,
      });
      setSelectedStudent(null);
      setNewEmail('');
      await loadStudents();
    } catch (err: unknown) {
      setEmailError(err instanceof Error ? err.message : 'Unable to request email correction.');
    } finally {
      setSubmittingCorrection(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  return (
    <>
      <header className="page-header">
        <p className="page-eyebrow">Admin · Student Roster</p>
        <h1 className="page-heading">Students &amp; Registrations</h1>
        <p className="page-lead">
          Search seed eligibility, registration claims, and email verification status. Email
          corrections stay pending until verified and preserve the student&apos;s stable identity.
        </p>
      </header>

      {banner && (
        <Alert
          onDismiss={() => {
            setBanner(null);
          }}
          title={banner.tone === 'success' ? 'Roster updated' : 'Action failed'}
          tone={banner.tone}
        >
          {banner.text}
        </Alert>
      )}

      {selectedStudent && (
        <Card
          eyebrow="Verified Email Correction"
          padding="md"
          subtitle={`Current email: ${selectedStudent.email ?? 'None registered'} · Stable ID: ${selectedStudent.studentId}`}
          title={`Update email for ${selectedStudent.fullName} (${selectedStudent.regNo})`}
          tone="elevated"
        >
          <form className="form-stack" noValidate onSubmit={(e) => void handleCorrectionSubmit(e)}>
            <Input
              error={emailError}
              hint="The replacement email is stored as pending and receives a verification link. The previous email stays active until verification completes."
              label="New email address"
              name="pendingEmail"
              onChange={(e) => {
                setNewEmail(e.target.value);
              }}
              placeholder="updated.address@campus.edu"
              type="email"
              value={newEmail}
            />
            <div className="form-actions">
              <Button
                disabled={submittingCorrection}
                loading={submittingCorrection}
                type="submit"
                variant="primary"
              >
                Send verification &amp; log audit
              </Button>
              <Button
                onClick={() => {
                  setSelectedStudent(null);
                  setEmailError(undefined);
                }}
                type="button"
                variant="ghost"
              >
                Cancel
              </Button>
            </div>
          </form>
        </Card>
      )}

      <Card padding="md" tone="forest">
        <div className="page-stack">
          <div className="filter-bar">
            <div className="filter-grow">
              <Input
                label="Search students"
                name="studentSearch"
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Registration number, name, or email"
                value={searchQuery}
              />
            </div>

            <div className="select-field">
              <label className="select-label" htmlFor="verification-filter">
                Verification status
              </label>
              <select
                className="select-control"
                id="verification-filter"
                onChange={(e) => {
                  setVerificationFilter(
                    e.target.value as 'all' | 'verified' | 'pending' | 'not_registered',
                  );
                  setPage(1);
                }}
                value={verificationFilter}
              >
                <option value="all">All statuses</option>
                <option value="verified">Verified</option>
                <option value="pending">Pending verification</option>
                <option value="not_registered">Not registered</option>
              </select>
            </div>
          </div>

          {loading ? (
            <StatePanel
              description="Loading student roster and registration verification status."
              state="loading"
              title="Fetching student registrations"
            />
          ) : error ? (
            <StatePanel
              action={
                <Button onClick={() => void loadStudents()} size="sm" variant="secondary">
                  Retry
                </Button>
              }
              description={error}
              state="error"
              title="Could not load student directory"
            />
          ) : rows.length === 0 ? (
            <StatePanel
              action={
                <Button
                  onClick={() => {
                    setSearchQuery('');
                    setVerificationFilter('all');
                    setPage(1);
                  }}
                  size="sm"
                  variant="secondary"
                >
                  Clear filters
                </Button>
              }
              description="No student records matched your current search or filter."
              state="empty"
              title="No matching students"
            />
          ) : (
            <>
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th scope="col">Reg. No.</th>
                      <th scope="col">Name</th>
                      <th scope="col">Email</th>
                      <th scope="col">Eligibility</th>
                      <th scope="col">Registration</th>
                      <th scope="col">Verification</th>
                      <th scope="col">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((student) => {
                      const isRegistered = Boolean(student.registrationId);
                      const verificationLabel = !isRegistered
                        ? 'Not started'
                        : student.pendingEmail
                          ? 'Pending new email'
                          : student.emailVerified
                            ? 'Verified'
                            : 'Pending';

                      return (
                        <tr key={student.studentId}>
                          <td className="mono-cell">{student.regNo}</td>
                          <td>{student.fullName}</td>
                          <td>
                            {student.email ?? '—'}
                            {student.pendingEmail ? (
                              <div className="muted-note">Pending: {student.pendingEmail}</div>
                            ) : null}
                          </td>
                          <td>
                            <StatusBadge
                              label={student.isEligible ? 'Eligible' : 'Ineligible'}
                              tone={student.isEligible ? 'success' : 'neutral'}
                            />
                          </td>
                          <td>
                            <StatusBadge
                              label={isRegistered ? 'Registered' : 'Not registered'}
                              tone={isRegistered ? 'accent' : 'neutral'}
                            />
                          </td>
                          <td>
                            <StatusBadge
                              label={verificationLabel}
                              tone={
                                verificationLabel === 'Verified'
                                  ? 'success'
                                  : verificationLabel.startsWith('Pending')
                                    ? 'warning'
                                    : 'neutral'
                              }
                            />
                          </td>
                          <td>
                            <div className="form-actions">
                              <Button
                                disabled={updatingEligibilityId === student.studentId}
                                loading={updatingEligibilityId === student.studentId}
                                onClick={() => void handleToggleEligibility(student)}
                                size="sm"
                                variant="ghost"
                              >
                                {student.isEligible ? 'Mark ineligible' : 'Mark eligible'}
                              </Button>
                              {isRegistered && (
                                <Button
                                  onClick={() => {
                                    setSelectedStudent(student);
                                    setNewEmail('');
                                    setEmailError(undefined);
                                  }}
                                  size="sm"
                                  variant="secondary"
                                >
                                  Correct email
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="pagination-bar">
                <span className="pagination-info">
                  Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, totalCount)} of{' '}
                  {totalCount} students (Page {page} of {totalPages})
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

export function AdminStudentsPage() {
  return (
    <AdminShell santaMessage="Every name matters.">
      <PageContainer size="wide">
        <div className="page-stack">
          <AdminAuthGuard unconfiguredFallback={<AdminStudentsPreview />}>
            <LiveAdminStudents />
          </AdminAuthGuard>
        </div>
      </PageContainer>
    </AdminShell>
  );
}
