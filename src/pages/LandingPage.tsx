import { useEffect, useRef, useState } from 'react';
import { ChristmasInteractionProvider } from '../components/interactions';
import { LandingChapters, ScrollChapterObserver } from '../components/landing';
import { PageContainer, StudentShell } from '../components/layout';
import { Alert } from '../components/ui';
import {
  EVENT_CONFIG_FIXTURE,
  LANDING_STATES,
  NON_PRODUCTION_FIXTURE_NOTICE,
  type LandingEventPhase,
} from '../fixtures/eventFixtures';
import {
  fetchPublicEventStatus,
  formatUtcInEventTimezone,
  type PublicEventStatus,
} from '../lib/registrationApi';
import './pages.css';

const PHASE_ORDER: readonly LandingEventPhase[] = [
  'before_registration',
  'registration_closed',
  'before_reveal',
  'after_reveal',
];

function deriveLandingPhase(status: PublicEventStatus): LandingEventPhase {
  if (status.revealActivatedAt) {
    return 'after_reveal';
  }
  if (status.assignmentsLocked) {
    return 'before_reveal';
  }
  if (!status.registrationOpen || status.participantsFrozen) {
    return 'registration_closed';
  }
  return 'before_registration';
}

export function LandingPage() {
  const [previewPhase, setPreviewPhase] = useState<LandingEventPhase>('before_registration');
  const [liveStatus, setLiveStatus] = useState<PublicEventStatus | null>(null);
  const storyRootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    void fetchPublicEventStatus().then((status) => {
      if (active && status) {
        setLiveStatus(status);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const activePhase = liveStatus ? deriveLandingPhase(liveStatus) : previewPhase;
  const current = LANDING_STATES[activePhase];
  const eventTitle = liveStatus?.eventName ?? EVENT_CONFIG_FIXTURE.eventName;
  const revealDisplay = liveStatus
    ? formatUtcInEventTimezone(liveStatus.revealAtUtc, liveStatus.timezone)
    : EVENT_CONFIG_FIXTURE.revealAtLocalDisplay;

  return (
    <StudentShell activeNav="home" className="cc-landing-page">
      <ChristmasInteractionProvider>
        <ScrollChapterObserver rootRef={storyRootRef} />
        <PageContainer size="default">
          <div className="page-stack" ref={storyRootRef}>
            {!liveStatus && (
              <div
                aria-label="Non-production fixture preview"
                className="preview-toolbar cc-landing-interactive-card"
                role="region"
              >
                <span className="preview-toolbar-label">
                  Non-production event state preview (no backend session)
                </span>
                <div
                  aria-label="Select event phase preview"
                  className="preview-pill-group"
                  role="group"
                >
                  {PHASE_ORDER.map((item) => (
                    <button
                      aria-pressed={previewPhase === item}
                      className="preview-pill"
                      key={item}
                      onClick={() => {
                        setPreviewPhase(item);
                      }}
                      type="button"
                    >
                      {LANDING_STATES[item].label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <LandingChapters
              current={current}
              eventTitle={eventTitle}
              revealDisplay={revealDisplay}
            />

            {!liveStatus && (
              <Alert className="cc-landing-interactive-card" title="Fixture Preview" tone="info">
                {NON_PRODUCTION_FIXTURE_NOTICE} Event state in production is fetched from the
                backend, not inferred from browser time.
              </Alert>
            )}
          </div>
        </PageContainer>
      </ChristmasInteractionProvider>
    </StudentShell>
  );
}
