import { useNavigate } from 'react-router-dom';
import type { LandingStateCopy } from '../../fixtures/eventFixtures';
import { useChristmasInteraction } from '../interactions';
import { ChristmasWorldScene } from '../world';
import './landing.css';
import { LandingHero } from './LandingHero';
import { RegistrationChapter } from './RegistrationChapter';
import { UnwrapChapter } from './UnwrapChapter';
import { VillageActionsDock } from './VillageActionsDock';
import { WaitingChapter } from './WaitingChapter';

export interface LandingChaptersProps {
  eventTitle: string;
  revealDisplay: string;
  current: LandingStateCopy;
}

const CHAPTER_LABELS = ['Invitation', 'Join the Magic', 'The Waiting', 'The Unwrap'] as const;

export function LandingChapters({ eventTitle, revealDisplay, current }: LandingChaptersProps) {
  const interaction = useChristmasInteraction();
  const navigate = useNavigate();
  const activeChapter = interaction?.activeChapter ?? 0;

  return (
    <div className="cc-landing-story">
      {/* Persistent full-page 3D backdrop + minimal HUD controls */}
      <ChristmasWorldScene
        eyebrow="Santa’s Sleigh Dispatch"
        message={current.santaMessage}
        mode="landing"
        onGiftActivate={() => {
          void navigate(current.ctaTo);
        }}
        onSantaEasterEgg={() => {
          void navigate('/admin');
        }}
        variant="immersive"
      />

      {/* Thin right-hand gold scroll progress rail */}
      <div aria-hidden="true" className="cc-scroll-rail">
        <span className="cc-scroll-rail-dot" />
      </div>

      {/* Subtle initial scroll cue hidden automatically once p >= 0.02 */}
      <div aria-hidden="true" className="cc-scroll-hint">
        Scroll
      </div>

      {/* Screen-reader chapter navigation landmark */}
      <nav aria-label="Story chapters" className="sr-only">
        <ol>
          {CHAPTER_LABELS.map((label, idx) => (
            <li aria-current={activeChapter === idx ? 'step' : undefined} key={label}>
              0{String(idx + 1)} · {label}
            </li>
          ))}
        </ol>
      </nav>

      <LandingHero current={current} eventTitle={eventTitle} revealDisplay={revealDisplay} />
      <RegistrationChapter />
      <WaitingChapter />
      <UnwrapChapter current={current} />

      <VillageActionsDock ctaTo={current.ctaTo} />
    </div>
  );
}
