import type { LandingStateCopy } from '../../fixtures/eventFixtures';
import { useChristmasInteraction } from '../interactions';
import { ChristmasWorldScene } from '../world';
import './landing.css';
import { LandingHero } from './LandingHero';
import { RegistrationChapter } from './RegistrationChapter';
import { UnwrapChapter } from './UnwrapChapter';
import { WaitingChapter } from './WaitingChapter';

export interface LandingChaptersProps {
  eventTitle: string;
  revealDisplay: string;
  current: LandingStateCopy;
}

const CHAPTER_LABELS = ['Invitation', 'Join the Magic', 'The Waiting', 'The Unwrap'] as const;

export function LandingChapters({ eventTitle, revealDisplay, current }: LandingChaptersProps) {
  const interaction = useChristmasInteraction();
  const activeChapter = interaction?.activeChapter ?? 0;

  return (
    <div className="cc-landing-story">
      {/* Persistent full-page 3D backdrop + HUD controls */}
      <ChristmasWorldScene
        eyebrow="Santa’s Sleigh Dispatch"
        message={current.santaMessage}
        mode="landing"
        variant="immersive"
      />

      {/* Quiet hairline editorial chapter strip */}
      <nav aria-label="Story chapters" className="cc-chapter-rail cc-landing-interactive-card">
        <span className="cc-chapter-rail-active">
          Chapter 0{String(activeChapter + 1)}: {CHAPTER_LABELS[activeChapter]}
        </span>
        <ol className="cc-chapter-rail-list">
          {CHAPTER_LABELS.map((label, idx) => (
            <li
              aria-current={activeChapter === idx ? 'step' : undefined}
              className={
                activeChapter === idx
                  ? 'cc-chapter-pill cc-chapter-pill--active'
                  : 'cc-chapter-pill'
              }
              key={label}
            >
              0{String(idx + 1)} · {label}
            </li>
          ))}
        </ol>
      </nav>

      <LandingHero current={current} eventTitle={eventTitle} revealDisplay={revealDisplay} />
      <RegistrationChapter />
      <WaitingChapter />
      <UnwrapChapter current={current} />
    </div>
  );
}
