import { useNavigate } from 'react-router-dom';
import { useChristmasInteraction } from '../interactions';
import { Button } from '../ui';

export interface VillageActionsDockProps {
  ctaTo: string;
}

/**
 * Accessible DOM hotspot dock ("Village actions") matching every 3D click target.
 * Remains visually tucked away until a keyboard or screen-reader user focuses inside.
 */
export function VillageActionsDock({ ctaTo }: VillageActionsDockProps) {
  const interaction = useChristmasInteraction();
  const navigate = useNavigate();

  if (!interaction) {
    return null;
  }

  return (
    <div aria-label="Village actions" className="cc-village-actions-dock" role="group">
      <div className="cc-village-actions-row">
        <Button
          onClick={() => {
            interaction.toggleHeroWindows();
          }}
          size="sm"
          type="button"
          variant="secondary"
        >
          Warm cottage windows
        </Button>
        <Button
          onClick={() => {
            interaction.triggerChimneyPuff();
          }}
          size="sm"
          type="button"
          variant="secondary"
        >
          Puff chimney smoke
        </Button>
        <Button
          onClick={() => {
            interaction.triggerSkyStar();
          }}
          size="sm"
          type="button"
          variant="secondary"
        >
          Trigger shooting star
        </Button>
        <Button
          onClick={() => {
            interaction.triggerGroundSnowPuff(0, 2.2);
          }}
          size="sm"
          type="button"
          variant="secondary"
        >
          Puff snowbank
        </Button>
        <Button
          onClick={() => {
            void navigate(ctaTo);
          }}
          size="sm"
          type="button"
          variant="primary"
        >
          Open doorstep gift
        </Button>
      </div>
      <p aria-live="polite" className="cc-village-actions-caption">
        {interaction.playNote ?? 'All winter village elements are ready for keyboard interaction.'}
      </p>
    </div>
  );
}
