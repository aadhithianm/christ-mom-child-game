import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChristmasWorldScene } from './ChristmasWorldScene';

function mockMatchMedia(reducedMotion: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)' ? reducedMotion : false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

describe('ChristmasWorldScene', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.resetModules();
  });

  it('falls back to static illustration when WebGL is unavailable and keeps message dismissible', async () => {
    const user = userEvent.setup();
    mockMatchMedia(false);

    render(
      <ChristmasWorldScene
        eyebrow="Santa’s Sleigh Dispatch"
        message="Ho Ho Ho! A little Christmas magic is waiting."
        mode="landing"
      />,
    );

    expect(
      screen.getByRole('region', { name: 'Snowy Christmas village and Santa sleigh arrival' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Static village illustration (WebGL unavailable).'),
    ).toBeInTheDocument();
    expect(screen.getByText('Ho Ho Ho! A little Christmas magic is waiting.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Dismiss sleigh dispatch' }));
    expect(
      screen.queryByText('Ho Ho Ho! A little Christmas magic is waiting.'),
    ).not.toBeInTheDocument();
  });

  it('honours prefers-reduced-motion even when WebGL is available', () => {
    mockMatchMedia(true);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
      () => ({}) as RenderingContext,
    );

    render(<ChristmasWorldScene message="Your surprise is being prepared." mode="waiting" />);

    expect(
      screen.getByText('Static village illustration (reduced motion active).'),
    ).toBeInTheDocument();
    expect(screen.getByText('Your surprise is being prepared.')).toBeInTheDocument();
  });

  it('lazy-loads 3D canvas when WebGL is supported and allows static toggle and replay', async () => {
    const user = userEvent.setup();
    mockMatchMedia(false);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
      () => ({}) as RenderingContext,
    );

    vi.doMock('./VillageCanvas', () => ({
      default: ({ onEnvelopeDelivered }: { onEnvelopeDelivered?: () => void }) => (
        <div data-testid="mock-village-canvas">
          <button
            onClick={() => {
              onEnvelopeDelivered?.();
            }}
            type="button"
          >
            Simulate delivery
          </button>
        </div>
      ),
    }));

    const { ChristmasWorldScene: DynamicScene } = await import('./ChristmasWorldScene');

    render(
      <DynamicScene message="Ho Ho Ho! A little Christmas magic is waiting." mode="landing" />,
    );

    await waitFor(() => {
      expect(screen.getByTestId('mock-village-canvas')).toBeInTheDocument();
    });

    expect(screen.getByText('Santa’s sleigh is crossing the snowy village.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Simulate delivery' }));
    expect(screen.getByText('Santa’s sleigh delivered your holiday note.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Static view' }));
    expect(screen.queryByTestId('mock-village-canvas')).not.toBeInTheDocument();
    expect(screen.getByText('Static village view.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Play 3D scene' }));
    await waitFor(() => {
      expect(screen.getByTestId('mock-village-canvas')).toBeInTheDocument();
    });
  });

  it('renders waiting mode region and caption cleanly', async () => {
    mockMatchMedia(false);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
      () => ({}) as RenderingContext,
    );

    vi.doMock('./VillageCanvas', () => ({
      default: () => <div data-testid="mock-waiting-canvas" />,
    }));

    const { ChristmasWorldScene: DynamicScene } = await import('./ChristmasWorldScene');

    render(<DynamicScene message="Your surprise is being prepared." mode="waiting" />);

    await waitFor(() => {
      expect(screen.getByTestId('mock-waiting-canvas')).toBeInTheDocument();
    });

    expect(
      screen.getByRole('region', {
        name: 'Christmas village square and distant sleigh scene',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('Winter village square with distant sleigh pass.')).toBeInTheDocument();
  });
});
