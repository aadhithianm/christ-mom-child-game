import { useCallback, useEffect, useState, type SyntheticEvent } from 'react';
import { AdminAuthGuard, AdminShell, PageContainer } from '../../components/layout';
import { Alert, Button, Card, Input, StatePanel, StatusBadge } from '../../components/ui';
import {
  ADMIN_ASSIGNMENT_STATUS_FIXTURE,
  NON_PRODUCTION_FIXTURE_NOTICE,
} from '../../fixtures/eventFixtures';
import {
  fetchAdminAssignmentStatus,
  fetchAdminStudents,
  freezeAdminParticipants,
  generateAdminAssignments,
  lockAdminAssignments,
  resolvePostLockWithdrawal,
  validateAdminAssignments,
  type AdminAssignmentStatus,
  type AdminStudentRow,
} from '../../lib/adminApi';
import '../pages.css';

type AssignmentViewMode = 'ready' | 'loading' | 'error';

function AdminAssignmentsPreview() {
  const [viewMode, setViewMode] = useState<AssignmentViewMode>('ready');
  const [isFrozen, setIsFrozen] = useState(ADMIN_ASSIGNMENT_STATUS_FIXTURE.participantsFrozen);
  const [isGenerated, setIsGenerated] = useState(ADMIN_ASSIGNMENT_STATUS_FIXTURE.drawGenerated);
  const [isValidated, setIsValidated] = useState(ADMIN_ASSIGNMENT_STATUS_FIXTURE.cycleValidated);
  const [isLocked, setIsLocked] = useState(ADMIN_ASSIGNMENT_STATUS_FIXTURE.assignmentsLocked);
  const [confirmAction, setConfirmAction] = useState<'freeze' | 'lock' | null>(null);

  return (
    <>
      <div className="preview-toolbar" role="region" aria-label="Non-production state preview">
        <span className="preview-toolbar-label">Non-production assignment status preview</span>
        <div className="preview-pill-group" role="group" aria-label="Assignment view state">
          {(
            [
              ['ready', 'Lifecycle Status'],
              ['loading', 'Loading'],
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
        <p className="page-eyebrow">Admin · Draw Lifecycle</p>
        <h1 className="page-heading">Assignments &amp; Cycle Lock</h1>
        <p className="page-lead">
          Control participant freeze, atomic draw generation, cycle validation, and final assignment
          lock.
        </p>
      </header>

      <Alert title="Confidentiality Guarantee" tone="warning">
        Pairing records are generated atomically inside the database and are never displayed,
        searchable, or exportable in the administrator interface.
      </Alert>

      {confirmAction && (
        <Alert
          action={
            <div className="form-actions">
              <Button
                onClick={() => {
                  if (confirmAction === 'freeze') {
                    setIsFrozen(true);
                  } else {
                    setIsLocked(true);
                  }
                  setConfirmAction(null);
                }}
                size="sm"
                variant="danger"
              >
                Confirm {confirmAction === 'freeze' ? 'freeze' : 'lock'}
              </Button>
              <Button
                onClick={() => {
                  setConfirmAction(null);
                }}
                size="sm"
                variant="ghost"
              >
                Cancel
              </Button>
            </div>
          }
          title={
            confirmAction === 'freeze'
              ? 'Confirm participant roster freeze'
              : 'Confirm irreversible assignment lock'
          }
          tone="warning"
        >
          {confirmAction === 'freeze'
            ? 'Freezing closes new student registration so the verified roster can enter the draw.'
            : 'Locking prevents any regeneration before reveal. Withdrawals after lock require an audited resolution.'}
        </Alert>
      )}

      <Card padding="lg" tone="forest">
        {viewMode === 'loading' && (
          <StatePanel
            description="Checking participant freeze, cycle invariants, and assignment lock state."
            state="loading"
            title="Loading draw lifecycle state"
          />
        )}

        {viewMode === 'error' && (
          <StatePanel
            action={
              <Button
                onClick={() => {
                  setViewMode('ready');
                }}
                size="sm"
                variant="secondary"
              >
                Retry
              </Button>
            }
            description="Could not retrieve assignment lifecycle status."
            state="error"
            title="Unable to check draw status"
          />
        )}

        {viewMode === 'ready' && (
          <div className="page-stack">
            <div className="checklist-row">
              <div>
                <h2 className="step-title">1. Participant Freeze</h2>
                <p className="muted-note">
                  {ADMIN_ASSIGNMENT_STATUS_FIXTURE.participantCount} verified eligible students
                  (minimum {ADMIN_ASSIGNMENT_STATUS_FIXTURE.minimumRequired} required) ·{' '}
                  {isFrozen
                    ? `Frozen ${ADMIN_ASSIGNMENT_STATUS_FIXTURE.frozenAtDisplay}`
                    : 'Not yet frozen'}
                </p>
              </div>
              <div className="form-actions">
                <StatusBadge
                  label={isFrozen ? 'Frozen' : 'Open'}
                  tone={isFrozen ? 'success' : 'warning'}
                />
                {!isFrozen ? (
                  <Button
                    onClick={() => {
                      setConfirmAction('freeze');
                    }}
                    size="sm"
                    variant="secondary"
                  >
                    Freeze participants
                  </Button>
                ) : null}
              </div>
            </div>

            <div className="checklist-row">
              <div>
                <h2 className="step-title">2. Atomic Draw Generation</h2>
                <p className="muted-note">
                  {isGenerated
                    ? `Generated ${ADMIN_ASSIGNMENT_STATUS_FIXTURE.generatedAtDisplay}`
                    : 'Waiting for frozen roster'}
                </p>
              </div>
              <div className="form-actions">
                <StatusBadge
                  label={isGenerated ? 'Generated' : 'Pending'}
                  tone={isGenerated ? 'success' : 'neutral'}
                />
                {isFrozen && !isGenerated ? (
                  <Button
                    onClick={() => {
                      setIsGenerated(true);
                    }}
                    size="sm"
                    variant="primary"
                  >
                    Generate draw
                  </Button>
                ) : null}
              </div>
            </div>

            <div className="checklist-row">
              <div>
                <h2 className="step-title">3. Cycle Invariant Validation</h2>
                <p className="muted-note">{ADMIN_ASSIGNMENT_STATUS_FIXTURE.validationSummary}</p>
              </div>
              <div className="form-actions">
                <StatusBadge
                  label={isValidated ? 'Validated' : 'Unverified'}
                  tone={isValidated ? 'success' : 'warning'}
                />
                {isGenerated && !isValidated ? (
                  <Button
                    onClick={() => {
                      setIsValidated(true);
                    }}
                    size="sm"
                    variant="secondary"
                  >
                    Validate cycle
                  </Button>
                ) : null}
              </div>
            </div>

            <div className="checklist-row">
              <div>
                <h2 className="step-title">4. Assignment Lock</h2>
                <p className="muted-note">
                  {isLocked
                    ? `Locked ${ADMIN_ASSIGNMENT_STATUS_FIXTURE.lockedAtDisplay} · Ready for reveal`
                    : 'Assignments must be locked before reveal activation'}
                </p>
              </div>
              <div className="form-actions">
                <StatusBadge
                  label={isLocked ? 'Locked' : 'Unlocked'}
                  tone={isLocked ? 'accent' : 'warning'}
                />
                {isValidated && !isLocked ? (
                  <Button
                    onClick={() => {
                      setConfirmAction('lock');
                    }}
                    size="sm"
                    variant="primary"
                  >
                    Lock assignments
                  </Button>
                ) : null}
              </div>
            </div>

            <div className="form-actions">
              <Button
                onClick={() => {
                  setIsFrozen(false);
                  setIsGenerated(false);
                  setIsValidated(false);
                  setIsLocked(false);
                  setConfirmAction(null);
                }}
                size="sm"
                variant="ghost"
              >
                Simulate pre-freeze preview
              </Button>
              <Button
                onClick={() => {
                  setIsFrozen(true);
                  setIsGenerated(true);
                  setIsValidated(true);
                  setIsLocked(true);
                  setConfirmAction(null);
                }}
                size="sm"
                variant="ghost"
              >
                Restore locked preview
              </Button>
            </div>
          </div>
        )}
      </Card>

      <Alert title="Non-production preview" tone="info">
        {NON_PRODUCTION_FIXTURE_NOTICE}
      </Alert>
    </>
  );
}

function LiveAdminAssignments() {
  const [status, setStatus] = useState<AdminAssignmentStatus | null>(null);
  const [participants, setParticipants] = useState<AdminStudentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<'freeze' | 'lock' | null>(null);
  const [banner, setBanner] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const [withdrawStudentId, setWithdrawStudentId] = useState('');
  const [withdrawReason, setWithdrawReason] = useState('');
  const [withdrawError, setWithdrawError] = useState<string | undefined>(undefined);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const nextStatus = await fetchAdminAssignmentStatus();
      setStatus(nextStatus);

      if (nextStatus.assignmentsGenerated && !nextStatus.revealActivatedAt) {
        const roster = await fetchAdminStudents({
          search: '',
          verificationFilter: 'verified',
          page: 1,
          pageSize: 100,
        });
        setParticipants(roster.rows.filter((row) => row.isEligible));
      } else {
        setParticipants([]);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to check draw lifecycle status.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  async function runAction(actionName: string, fn: () => Promise<string>) {
    setBusyAction(actionName);
    setBanner(null);
    try {
      const successText = await fn();
      setBanner({ tone: 'success', text: successText });
      await loadStatus();
    } catch (err: unknown) {
      setBanner({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Assignment lifecycle action failed.',
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleWithdrawalSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!withdrawStudentId) {
      setWithdrawError('Select the verified participant to withdraw.');
      return;
    }
    if (withdrawReason.trim().length < 5) {
      setWithdrawError('Provide an audit reason of at least 5 characters.');
      return;
    }

    setWithdrawError(undefined);
    await runAction('withdraw', async () => {
      const res = await resolvePostLockWithdrawal(withdrawStudentId, withdrawReason);
      setWithdrawStudentId('');
      setWithdrawReason('');
      return `Withdrawal resolved and closed single-cycle invariants re-verified across ${String(res.remainingCount)} participants.`;
    });
  }

  return (
    <>
      <header className="page-header">
        <p className="page-eyebrow">Admin · Draw Lifecycle</p>
        <h1 className="page-heading">Assignments &amp; Cycle Lock</h1>
        <p className="page-lead">
          Control participant freeze, atomic draw generation, cycle validation, and final assignment
          lock.
        </p>
      </header>

      <Alert title="Confidentiality Guarantee" tone="warning">
        Pairing records are generated atomically inside the database and are never displayed,
        searchable, or exportable in the administrator interface.
      </Alert>

      {banner && (
        <Alert
          onDismiss={() => {
            setBanner(null);
          }}
          title={banner.tone === 'success' ? 'Lifecycle updated' : 'Action blocked'}
          tone={banner.tone}
        >
          {banner.text}
        </Alert>
      )}

      {confirmAction && (
        <Alert
          action={
            <div className="form-actions">
              <Button
                disabled={busyAction !== null}
                loading={busyAction === confirmAction}
                onClick={() => {
                  const current = confirmAction;
                  setConfirmAction(null);
                  if (current === 'freeze') {
                    void runAction('freeze', async () => {
                      const res = await freezeAdminParticipants();
                      return `Frozen ${String(res.eligibleVerifiedCount)} eligible verified participants and closed new registrations.`;
                    });
                  } else {
                    void runAction('lock', async () => {
                      const res = await lockAdminAssignments();
                      return `Locked ${String(res.assignmentCount)} circular assignments. Reveal may now be scheduled or activated.`;
                    });
                  }
                }}
                size="sm"
                variant="danger"
              >
                Confirm {confirmAction === 'freeze' ? 'freeze' : 'lock'}
              </Button>
              <Button
                onClick={() => {
                  setConfirmAction(null);
                }}
                size="sm"
                variant="ghost"
              >
                Cancel
              </Button>
            </div>
          }
          title={
            confirmAction === 'freeze'
              ? 'Confirm participant roster freeze'
              : 'Confirm irreversible assignment lock'
          }
          tone="warning"
        >
          {confirmAction === 'freeze'
            ? 'Freezing closes new student registration so the verified roster can enter the draw.'
            : 'Locking prevents any regeneration before reveal. Withdrawals after lock require an audited resolution.'}
        </Alert>
      )}

      {loading ? (
        <Card padding="lg" tone="forest">
          <StatePanel
            description="Checking participant freeze, cycle invariants, and assignment lock state."
            state="loading"
            title="Loading draw lifecycle state"
          />
        </Card>
      ) : error || !status ? (
        <Card padding="lg" tone="forest">
          <StatePanel
            action={
              <Button onClick={() => void loadStatus()} size="sm" variant="secondary">
                Retry
              </Button>
            }
            description={error ?? 'Could not retrieve assignment lifecycle status.'}
            state="error"
            title="Unable to check draw status"
          />
        </Card>
      ) : (
        <>
          <Card padding="lg" tone="forest">
            <div className="page-stack">
              <div className="checklist-row">
                <div>
                  <h2 className="step-title">1. Participant Freeze</h2>
                  <p className="muted-note">
                    {status.eligibleVerifiedCount} eligible verified participants (minimum{' '}
                    {status.minimumRequired} required) ·{' '}
                    {status.participantsFrozen
                      ? `Frozen (${status.participantsFrozenAt ?? 'recorded'})`
                      : 'Not yet frozen'}
                  </p>
                </div>
                <div className="form-actions">
                  <StatusBadge
                    label={status.participantsFrozen ? 'Frozen' : 'Open'}
                    tone={status.participantsFrozen ? 'success' : 'warning'}
                  />
                  {!status.participantsFrozen && (
                    <Button
                      disabled={
                        busyAction !== null || status.eligibleVerifiedCount < status.minimumRequired
                      }
                      onClick={() => {
                        setConfirmAction('freeze');
                      }}
                      size="sm"
                      variant="secondary"
                    >
                      Freeze participants
                    </Button>
                  )}
                </div>
              </div>

              <div className="checklist-row">
                <div>
                  <h2 className="step-title">2. Atomic Draw Generation</h2>
                  <p className="muted-note">
                    {status.assignmentsGenerated
                      ? `Generated ${String(status.assignmentCount)} circular pairs`
                      : 'Waiting for frozen roster'}
                  </p>
                </div>
                <div className="form-actions">
                  <StatusBadge
                    label={status.assignmentsGenerated ? 'Generated' : 'Pending'}
                    tone={status.assignmentsGenerated ? 'success' : 'neutral'}
                  />
                  {status.participantsFrozen && !status.assignmentsGenerated && (
                    <Button
                      disabled={busyAction !== null}
                      loading={busyAction === 'generate'}
                      onClick={() => {
                        void runAction('generate', async () => {
                          const res = await generateAdminAssignments();
                          return `Generated ${String(res.assignmentCount)} one-to-one circular assignments atomically.`;
                        });
                      }}
                      size="sm"
                      variant="primary"
                    >
                      Generate draw
                    </Button>
                  )}
                </div>
              </div>

              <div className="checklist-row">
                <div>
                  <h2 className="step-title">3. Cycle Invariant Validation</h2>
                  <p className="muted-note">
                    {status.assignmentsValidated
                      ? 'Verified: zero self-assignments, 1-to-1 bijection, single closed cycle'
                      : 'Run server-side cycle invariant validation before locking'}
                  </p>
                </div>
                <div className="form-actions">
                  <StatusBadge
                    label={status.assignmentsValidated ? 'Validated' : 'Unverified'}
                    tone={status.assignmentsValidated ? 'success' : 'warning'}
                  />
                  {status.assignmentsGenerated && !status.assignmentsValidated && (
                    <Button
                      disabled={busyAction !== null}
                      loading={busyAction === 'validate'}
                      onClick={() => {
                        void runAction('validate', async () => {
                          const res = await validateAdminAssignments();
                          return `Validated closed-cycle invariants across all ${String(res.assignmentCount)} participants.`;
                        });
                      }}
                      size="sm"
                      variant="secondary"
                    >
                      Validate cycle
                    </Button>
                  )}
                </div>
              </div>

              <div className="checklist-row">
                <div>
                  <h2 className="step-title">4. Assignment Lock</h2>
                  <p className="muted-note">
                    {status.assignmentsLocked
                      ? `Locked (${status.assignmentsLockedAt ?? 'recorded'}) · Ready for reveal`
                      : 'Assignments must be validated and locked before reveal activation'}
                  </p>
                </div>
                <div className="form-actions">
                  <StatusBadge
                    label={status.assignmentsLocked ? 'Locked' : 'Unlocked'}
                    tone={status.assignmentsLocked ? 'accent' : 'warning'}
                  />
                  {status.assignmentsValidated && !status.assignmentsLocked && (
                    <Button
                      disabled={busyAction !== null}
                      onClick={() => {
                        setConfirmAction('lock');
                      }}
                      size="sm"
                      variant="primary"
                    >
                      Lock assignments
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </Card>

          {status.assignmentsGenerated && !status.revealActivatedAt && (
            <Card
              eyebrow="Controlled Exception Handling"
              padding="md"
              subtitle="Resolves a post-draw participant withdrawal by splicing their Mom directly to their Child atomically without regenerating other pairings or exposing mappings."
              title="Audited Withdrawal Resolution"
              tone="elevated"
            >
              <form
                className="form-stack"
                noValidate
                onSubmit={(e) => void handleWithdrawalSubmit(e)}
              >
                <div className="select-field">
                  <label className="select-label" htmlFor="withdraw-student-select">
                    Withdrawing participant
                  </label>
                  <select
                    className="select-control"
                    id="withdraw-student-select"
                    onChange={(e) => {
                      setWithdrawStudentId(e.target.value);
                    }}
                    value={withdrawStudentId}
                  >
                    <option value="">Select verified participant…</option>
                    {participants.map((student) => (
                      <option key={student.studentId} value={student.studentId}>
                        {student.regNo} — {student.fullName}
                      </option>
                    ))}
                  </select>
                </div>

                <Input
                  error={withdrawError}
                  hint="Recorded in the operational audit log without disclosing pairing identities."
                  label="Audit reason"
                  name="withdrawReason"
                  onChange={(e) => {
                    setWithdrawReason(e.target.value);
                  }}
                  placeholder="e.g. Student withdrew from semester exchange"
                  value={withdrawReason}
                />

                <div className="form-actions">
                  <Button
                    disabled={busyAction !== null || status.assignmentCount < 3}
                    loading={busyAction === 'withdraw'}
                    type="submit"
                    variant="danger"
                  >
                    Resolve withdrawal &amp; audit
                  </Button>
                  {status.assignmentCount < 3 && (
                    <span className="muted-note">
                      Requires at least 3 active participants to withdraw safely.
                    </span>
                  )}
                </div>
              </form>
            </Card>
          )}
        </>
      )}
    </>
  );
}

export function AdminAssignmentsPage() {
  return (
    <AdminShell santaMessage="Every gift will find one quiet destination.">
      <PageContainer size="wide">
        <div className="page-stack">
          <AdminAuthGuard unconfiguredFallback={<AdminAssignmentsPreview />}>
            <LiveAdminAssignments />
          </AdminAuthGuard>
        </div>
      </PageContainer>
    </AdminShell>
  );
}
