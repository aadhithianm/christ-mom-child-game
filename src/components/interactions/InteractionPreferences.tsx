import { Button } from '../ui';
import { useChristmasInteraction } from './interactionContext';

/**
 * Explicit motion/effects preference toggle per Prompt 02 Section D.
 * Disabled cleanly when OS reduced-motion is already active.
 */
export function InteractionPreferences() {
  const interaction = useChristmasInteraction();
  if (!interaction || interaction.reducedMotion) {
    return null;
  }

  return (
    <Button
      aria-pressed={!interaction.effectsEnabled}
      onClick={() => {
        interaction.setEffectsEnabled(!interaction.effectsEnabled);
      }}
      size="sm"
      type="button"
      variant="ghost"
    >
      {interaction.effectsEnabled ? 'Calm mode' : 'Enable effects'}
    </Button>
  );
}
