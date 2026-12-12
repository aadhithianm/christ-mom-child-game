import { useChristmasInteraction } from '../interactions';
import { Button, Card } from '../ui';

/**
 * Chapter 3 (55–80%): The Waiting + accessible interactive village actions.
 * Confirms that assignments stay sealed on the server until reveal activation.
 */
export function WaitingChapter() {
  const interaction = useChristmasInteraction();

  const handleLightNextLantern = () => {
    if (!interaction) {
      return;
    }
    const nextId = interaction.warmedLanterns.includes('west') ? 'east' : 'west';
    interaction.toggleLantern(nextId);
  };

  return (
    <section
      aria-labelledby="chapter-waiting-heading"
      className="cc-landing-chapter-band"
      data-chapter="2"
    >
      <Card
        as="article"
        className="cc-landing-interactive-card cc-landing-chapter-card"
        padding="md"
        tone="forest"
      >
        <div className="page-stack">
          <p className="step-number">Chapter 03 · The Waiting</p>
          <h2 className="step-title" id="chapter-waiting-heading">
            Quietly Prepared Behind Closed Doors
          </h2>
          <p className="page-lead">
            While the village prepares for Christmas Eve, all participant pairings remain sealed on
            the server. Checking your status confirms your verified seat without ever showing
            another student&apos;s match.
          </p>

          <div aria-label="Interactive village activities" className="cc-play-bar" role="group">
            <div className="page-stack" style={{ gap: '0.35rem' }}>
              <span className="page-eyebrow">Explore the Winter Village</span>
              <p aria-live="polite" className="cc-play-note">
                {interaction?.playNote ??
                  'Watch the sleigh pause above the cottage and deliver the gift, or tap the lanterns, pine tree, and sleigh.'}
              </p>
            </div>

            <div className="cc-play-actions">
              <Button onClick={handleLightNextLantern} size="sm" type="button" variant="secondary">
                Light lantern
              </Button>
              <Button
                onClick={() => {
                  interaction?.triggerTreeChime();
                }}
                size="sm"
                type="button"
                variant="secondary"
              >
                Chime tree
              </Button>
              <Button
                onClick={() => {
                  interaction?.requestSleighWave();
                }}
                size="sm"
                type="button"
                variant="ghost"
              >
                Wave to Santa
              </Button>
            </div>
          </div>
        </div>
      </Card>
    </section>
  );
}
