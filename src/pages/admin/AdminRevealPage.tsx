import { useState, type SyntheticEvent } from 'react';
import { AdminShell, PageContainer } from '../../components/layout';
import { Alert, Button, Card, Input, StatusBadge } from '../../components/ui';
import { EVENT_CONFIG_FIXTURE, NON_PRODUCTION_FIXTURE_NOTICE } from '../../fixtures/eventFixtures';
import '../pages.css';

export function AdminRevealPage() {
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
    <AdminShell santaMessage="Everything is ready for the big reveal.">
      <PageContainer size="wide">
        <div className="page-stack">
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
              Students can now authenticate to retrieve their assigned Christmas Child, and
              individual reveal notifications are queued without duplicates. Activation cannot be
              rolled back.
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
                  trigger. Once activated, reveal cannot be reversed and notifications are queued
                  for all verified students.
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
                    This action is irreversible. Every verified participant will receive one
                    individual reveal notification containing a secure sign-in link.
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
        </div>
      </PageContainer>
    </AdminShell>
  );
}
