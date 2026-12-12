import { useCallback, useEffect, useState, type SyntheticEvent } from 'react';
import { AdminAuthGuard, AdminShell, PageContainer } from '../../components/layout';
import { Alert, Button, Card, Input, StatePanel, StatusBadge } from '../../components/ui';
import { EVENT_CONFIG_FIXTURE, NON_PRODUCTION_FIXTURE_NOTICE } from '../../fixtures/eventFixtures';
import {
  activateAdminRevealNow,
  fetchAdminRevealStatus,
  localDateTimeInTimezoneToUtcIso,
  scheduleAdminReveal,
  type AdminRevealStatus,
} from '../../lib/adminApi';
import { formatUtcInEventTimezone } from '../../lib/registrationApi';
import '../pages.css';

function AdminRevealPreview() {
  const [revealDate, setRevealDate] = useState('2026-12-20');
  const [revealTime, setRevealTime] = useState('18:00');
  const [timezone, setTimezone] = useState(EVENT_CONFIG_FIXTURE.timezone);
  const [autoSchedule, setAutoSchedule] = useState(true);
  const [revealActive, setRevealActive] = useState(false);
  const [confirmManualOpen, setConfirmManualOpen] = useState(false);
  const [scheduleFeedback, setScheduleFeedback] = useState<string | null>(null);

  function handleSaveSchedule(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    setScheduleFeedback(
      `Scheduled reveal saved for ${revealDate} ${revealTime} (${timezone}). Stored in UTC on the backend.`,
    );
  }

  return (
    <>
      <header className="page-header">
        <div className="page-header-row">
          <div>
            <p className="page-eyebrow">Admin · Reveal Control</p>
            <h1 className="page-heading">Schedule &amp; Activation</h1>
          </div>
          <StatusBadge
            label={revealActive ? 'Reveal Active (Irreversible)' : 'Scheduled'}
            tone={revealActive ? 'success' : 'accent'}
          />
        </div>
        <p className="page-lead">
          Configure the reveal timestamp in the event timezone and manage automatic or manual
          activation. Both paths invoke the same idempotent backend reveal operation.
        </p>
      </header>

      {scheduleFeedback && (
        <Alert
          onDismiss={() => {
            setScheduleFeedback(null);
          }}
          title="Schedule updated"
          tone="success"
        >
          {scheduleFeedback}
        </Alert>
      )}

      {revealActive && (
        <Alert title="Reveal is permanently active" tone="success">
          Students can now authenticate to retrieve their assigned Christmas Child, and individual
          reveal notifications are queued without duplicates. Activation cannot be rolled back.
        </Alert>
      )}

      <div className="admin-two-col">
        <Card
          eyebrow="Timestamp Configuration"
          padding="lg"
          title="Automatic Schedule"
          tone="forest"
        >
          <form className="form-stack" onSubmit={handleSaveSchedule}>
            <Input
              disabled={revealActive}
              label="Reveal date"
              name="revealDate"
              onChange={(e) => {
                setRevealDate(e.target.value);
              }}
              type="date"
              value={revealDate}
            />

            <Input
              disabled={revealActive}
              label="Reveal time"
              name="revealTime"
              onChange={(e) => {
                setRevealTime(e.target.value);
              }}
              type="time"
              value={revealTime}
            />

            <div className="select-field">
              <label className="select-label" htmlFor="event-timezone">
                Event timezone (IANA)
              </label>
              <select
                className="select-control"
                disabled={revealActive}
                id="event-timezone"
                onChange={(e) => {
                  setTimezone(e.target.value);
                }}
                value={timezone}
              >
                <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                <option value="UTC">UTC</option>
                <option value="America/New_York">America/New_York (EST/EDT)</option>
                <option value="Europe/London">Europe/London (GMT/BST)</option>
              </select>
            </div>

            <dl className="detail-list">
              <div className="detail-item">
                <dt className="detail-label">Stored UTC Timestamp</dt>
                <dd className="detail-value detail-value-mono">
                  {EVENT_CONFIG_FIXTURE.revealAtUtc}
                </dd>
              </div>
              <div className="detail-item">
                <dt className="detail-label">Automatic Trigger</dt>
                <dd className="detail-value">
                  <Button
                    disabled={revealActive}
                    onClick={() => {
                      setAutoSchedule((prev) => !prev);
                    }}
                    size="sm"
                    type="button"
                    variant="secondary"
                  >
                    {autoSchedule ? 'Automatic: Enabled' : 'Automatic: Paused'}
                  </Button>
                </dd>
              </div>
            </dl>

            <div className="form-actions">
              <Button disabled={revealActive} type="submit" variant="primary">
                Save schedule
              </Button>
            </div>
          </form>
        </Card>

        <Card
          eyebrow="Manual Override"
          padding="lg"
          subtitle="Requires validated and locked assignments."
          title="Immediate Activation"
          tone="elevated"
        >
          <div className="page-stack">
            <p className="muted-note">
              Manual activation calls the same idempotent backend operation as the scheduled
              trigger. Once activated, reveal cannot be reversed and notifications are queued for
              all verified students.
            </p>

            {confirmManualOpen && !revealActive ? (
              <Alert
                action={
                  <div className="form-actions">
                    <Button
                      onClick={() => {
                        setRevealActive(true);
                        setConfirmManualOpen(false);
                      }}
                      size="sm"
                      variant="danger"
                    >
                      Confirm irreversible activation
                    </Button>
                    <Button
                      onClick={() => {
                        setConfirmManualOpen(false);
                      }}
                      size="sm"
                      variant="ghost"
                    >
                      Cancel
                    </Button>
                  </div>
                }
                title="Activate reveal for all verified students?"
                tone="warning"
              >
                This action is irreversible. Every verified participant will receive one individual
                reveal notification containing a secure sign-in link.
              </Alert>
            ) : (
              <div className="form-actions">
                <Button
                  disabled={revealActive}
                  onClick={() => {
                    setConfirmManualOpen(true);
                  }}
                  variant="danger"
                >
                  {revealActive ? 'Reveal Already Active' : 'Activate Reveal Now'}
                </Button>
                {revealActive && (
                  <Button
                    onClick={() => {
                      setRevealActive(false);
                    }}
                    size="sm"
                    variant="ghost"
                  >
                    Reset preview
                  </Button>
                )}
              </div>
            )}
          </div>
        </Card>
      </div>

      <Alert title="Non-production preview" tone="info">
        {NON_PRODUCTION_FIXTURE_NOTICE}
      </Alert>
    </>
  );
}

function formatUtcToInputParts(
  isoUtc: string | null,
  timeZone: string,
): { date: string; time: string } {
  if (!isoUtc) {
    return { date: '2026-12-24', time: '18:00' };
  }
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(new Date(isoUtc));
    const map = new Map<string, string>();
    for (const p of parts) {
      map.set(p.type, p.value);
    }
    const yr = map.get('year') ?? '2026';
    const mo = map.get('month') ?? '12';
    const da = map.get('day') ?? '24';
    const hrRaw = map.get('hour') ?? '18';
    const hr = hrRaw === '24' ? '00' : hrRaw;
    const mi = map.get('minute') ?? '00';
    return { date: `${yr}-${mo}-${da}`, time: `${hr}:${mi}` };
  } catch {
    return { date: '2026-12-24', time: '18:00' };
  }
}

function LiveAdminReveal() {
  const [status, setStatus] = useState<AdminRevealStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [revealDate, setRevealDate] = useState('2026-12-24');
  const [revealTime, setRevealTime] = useState('18:00');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [autoSchedule, setAutoSchedule] = useState(true);

  const [savingSchedule, setSavingSchedule] = useState(false);
  const [activating, setActivating] = useState(false);
  const [confirmManualOpen, setConfirmManualOpen] = useState(false);
  const [banner, setBanner] = useState<{
    tone: 'success' | 'error';
    title: string;
    text: string;
  } | null>(null);

  const loadRevealStatus = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await fetchAdminRevealStatus();
      setStatus(next);
      setTimezone(next.timezone);
      setAutoSchedule(next.revealAutoEnabled);
      const parts = formatUtcToInputParts(next.revealAtUtc, next.timezone);
      setRevealDate(parts.date);
      setRevealTime(parts.time);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load reveal settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRevealStatus();
  }, [loadRevealStatus]);

  async function handleSaveSchedule(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const utcIso = localDateTimeInTimezoneToUtcIso(revealDate, revealTime, timezone);
    if (!utcIso) {
      setBanner({
        tone: 'error',
        title: 'Invalid schedule',
        text: 'Enter a valid reveal date, time, and IANA timezone.',
      });
      return;
    }

    setSavingSchedule(true);
    setBanner(null);
    try {
      const saved = await scheduleAdminReveal({
        revealAtUtc: utcIso,
        timezone,
        autoEnabled: autoSchedule,
      });
      setBanner({
        tone: 'success',
        title: 'Schedule saved',
        text: `Reveal scheduled for ${formatUtcInEventTimezone(saved.revealAtUtc, saved.timezone)} (stored UTC: ${saved.revealAtUtc}).`,
      });
      await loadRevealStatus();
    } catch (err: unknown) {
      setBanner({
        tone: 'error',
        title: 'Schedule update failed',
        text: err instanceof Error ? err.message : 'Unable to save reveal schedule.',
      });
    } finally {
      setSavingSchedule(false);
    }
  }

  async function handleActivateNow() {
    setActivating(true);
    setBanner(null);
    try {
      const res = await activateAdminRevealNow();
      setConfirmManualOpen(false);
      setBanner({
        tone: 'success',
        title: res.alreadyActive ? 'Reveal was already active' : 'Reveal permanently activated',
        text: `Reveal active since ${res.revealActivatedAt}. Queued ${String(res.queuedCount)} reveal notifications (${String(res.delivery.sent)} sent, ${String(res.delivery.failed)} failed).`,
      });
      await loadRevealStatus();
    } catch (err: unknown) {
      setBanner({
        tone: 'error',
        title: 'Activation blocked',
        text: err instanceof Error ? err.message : 'Unable to activate reveal.',
      });
    } finally {
      setActivating(false);
    }
  }

  if (loading) {
    return (
      <Card padding="lg" tone="forest">
        <StatePanel
          description="Loading reveal schedule, assignment lock status, and activation state."
          state="loading"
          title="Loading reveal control"
        />
      </Card>
    );
  }

  if (error || !status) {
    return (
      <Card padding="lg" tone="forest">
        <StatePanel
          action={
            <Button onClick={() => void loadRevealStatus()} size="sm" variant="secondary">
              Retry
            </Button>
          }
          description={error ?? 'Unable to load reveal settings.'}
          state="error"
          title="Could not load reveal configuration"
        />
      </Card>
    );
  }

  const revealActive = Boolean(status.revealActivatedAt);

  return (
    <>
      <header className="page-header">
        <div className="page-header-row">
          <div>
            <p className="page-eyebrow">Admin · Reveal Control</p>
            <h1 className="page-heading">Schedule &amp; Activation</h1>
          </div>
          <StatusBadge
            label={revealActive ? 'Reveal Active (Irreversible)' : 'Scheduled / Standby'}
            tone={revealActive ? 'success' : 'accent'}
          />
        </div>
        <p className="page-lead">
          Configure the reveal timestamp in the event timezone and manage automatic or manual
          activation. Both paths invoke the same idempotent backend reveal operation.
        </p>
      </header>

      {banner && (
        <Alert
          onDismiss={() => {
            setBanner(null);
          }}
          title={banner.title}
          tone={banner.tone}
        >
          {banner.text}
        </Alert>
      )}

      {revealActive && (
        <Alert title="Reveal is permanently active" tone="success">
          Activated at {formatUtcInEventTimezone(status.revealActivatedAt, status.timezone)}.
          Students can now authenticate to retrieve their assigned Christmas Child. Activation
          cannot be rolled back.
        </Alert>
      )}

      {!status.assignmentsLocked && !revealActive && (
        <Alert title="Assignments must be locked first" tone="warning">
          Freeze participants, generate the circular draw, validate invariants, and lock assignments
          before activating reveal.
        </Alert>
      )}

      <div className="admin-two-col">
        <Card
          eyebrow="Timestamp Configuration"
          padding="lg"
          title="Automatic Schedule"
          tone="forest"
        >
          <form className="form-stack" noValidate onSubmit={(e) => void handleSaveSchedule(e)}>
            <Input
              disabled={revealActive}
              label="Reveal date"
              name="revealDate"
              onChange={(e) => {
                setRevealDate(e.target.value);
              }}
              type="date"
              value={revealDate}
            />

            <Input
              disabled={revealActive}
              label="Reveal time"
              name="revealTime"
              onChange={(e) => {
                setRevealTime(e.target.value);
              }}
              type="time"
              value={revealTime}
            />

            <div className="select-field">
              <label className="select-label" htmlFor="event-timezone">
                Event timezone (IANA)
              </label>
              <select
                className="select-control"
                disabled={revealActive}
                id="event-timezone"
                onChange={(e) => {
                  setTimezone(e.target.value);
                }}
                value={timezone}
              >
                <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                <option value="UTC">UTC</option>
                <option value="America/New_York">America/New_York (EST/EDT)</option>
                <option value="Europe/London">Europe/London (GMT/BST)</option>
              </select>
            </div>

            <dl className="detail-list">
              <div className="detail-item">
                <dt className="detail-label">Stored UTC Timestamp</dt>
                <dd className="detail-value detail-value-mono">
                  {status.revealAtUtc ?? 'Not scheduled yet'}
                </dd>
              </div>
              <div className="detail-item">
                <dt className="detail-label">Automatic Trigger</dt>
                <dd className="detail-value">
                  <Button
                    disabled={revealActive}
                    onClick={() => {
                      setAutoSchedule((prev) => !prev);
                    }}
                    size="sm"
                    type="button"
                    variant="secondary"
                  >
                    {autoSchedule ? 'Automatic: Enabled' : 'Automatic: Paused'}
                  </Button>
                </dd>
              </div>
            </dl>

            <div className="form-actions">
              <Button
                disabled={revealActive || savingSchedule}
                loading={savingSchedule}
                type="submit"
                variant="primary"
              >
                Save schedule
              </Button>
            </div>
          </form>
        </Card>

        <Card
          eyebrow="Manual Override"
          padding="lg"
          subtitle="Requires validated and locked assignments."
          title="Immediate Activation"
          tone="elevated"
        >
          <div className="page-stack">
            <p className="muted-note">
              Manual activation calls the same idempotent backend operation as the scheduled
              trigger. Once activated, reveal cannot be reversed and notifications are queued for
              all verified students.
            </p>

            {confirmManualOpen && !revealActive ? (
              <Alert
                action={
                  <div className="form-actions">
                    <Button
                      disabled={activating}
                      loading={activating}
                      onClick={() => void handleActivateNow()}
                      size="sm"
                      variant="danger"
                    >
                      Confirm irreversible activation
                    </Button>
                    <Button
                      onClick={() => {
                        setConfirmManualOpen(false);
                      }}
                      size="sm"
                      variant="ghost"
                    >
                      Cancel
                    </Button>
                  </div>
                }
                title="Activate reveal for all verified students?"
                tone="warning"
              >
                This action is irreversible. Every verified participant will receive one individual
                reveal notification containing a secure sign-in link.
              </Alert>
            ) : (
              <div className="form-actions">
                <Button
                  disabled={revealActive || !status.assignmentsLocked}
                  onClick={() => {
                    setConfirmManualOpen(true);
                  }}
                  variant="danger"
                >
                  {revealActive ? 'Reveal Already Active' : 'Activate Reveal Now'}
                </Button>
              </div>
            )}
          </div>
        </Card>
      </div>
    </>
  );
}

export function AdminRevealPage() {
  return (
    <AdminShell santaMessage="Everything is ready for the big reveal.">
      <PageContainer size="wide">
        <div className="page-stack">
          <AdminAuthGuard unconfiguredFallback={<AdminRevealPreview />}>
            <LiveAdminReveal />
          </AdminAuthGuard>
        </div>
      </PageContainer>
    </AdminShell>
  );
}
