import { useState } from 'react';
import { AdminShell, PageContainer } from '../../components/layout';
import { Alert, Button, Card, StatePanel, StatusBadge } from '../../components/ui';
import {
  ADMIN_ASSIGNMENT_STATUS_FIXTURE,
  NON_PRODUCTION_FIXTURE_NOTICE,
} from '../../fixtures/eventFixtures';
import '../pages.css';

type AssignmentViewMode = 'ready' | 'loading' | 'error';

export function AdminAssignmentsPage() {
  const [viewMode, setViewMode] = useState<AssignmentViewMode>('ready');
  const [isFrozen, setIsFrozen] = useState(ADMIN_ASSIGNMENT_STATUS_FIXTURE.participantsFrozen);
  const [isGenerated, setIsGenerated] = useState(ADMIN_ASSIGNMENT_STATUS_FIXTURE.drawGenerated);
  const [isValidated, setIsValidated] = useState(ADMIN_ASSIGNMENT_STATUS_FIXTURE.cycleValidated);
  const [isLocked, setIsLocked] = useState(ADMIN_ASSIGNMENT_STATUS_FIXTURE.assignmentsLocked);
  const [confirmAction, setConfirmAction] = useState<'freeze' | 'lock' | null>(null);

  return (
    <AdminShell santaMessage="Every gift will find one quiet destination.">
      <PageContainer size="wide">
        <div className="page-stack">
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
              Control participant freeze, atomic draw generation, cycle validation, and final
              assignment lock.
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
                    <p className="muted-note">
                      {ADMIN_ASSIGNMENT_STATUS_FIXTURE.validationSummary}
                    </p>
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
        </div>
      </PageContainer>
    </AdminShell>
  );
}
