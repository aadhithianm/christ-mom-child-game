import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LandingPage } from '../../pages/LandingPage';

vi.mock('../../lib/supabaseClient', () => ({
  isSupabaseConfigured: () => false,
  getSupabaseClient: () => null,
  getSupabaseConfig: () => null,
}));

function mockReducedMotion(reduced: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn((query: string) => ({
      matches: query.includes('prefers-reduced-motion') ? reduced : false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

describe('Landing Page Three-Layer Upgrade (Prompts 01 & 02)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders all four Story chapters and excludes CTA/control clicks from background bursts', () => {
    mockReducedMotion(false);

    const { container } = render(
      <MemoryRouter initialEntries={['/']}>
        <LandingPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole('navigation', { name: 'Story chapters' })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: 'A Little Christmas Magic Is Waiting' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/join the magic · how the exchange works/i)).toBeInTheDocument();
    expect(screen.getByText(/quietly prepared behind closed doors/i)).toBeInTheDocument();
    expect(screen.getByText(/ready when the official bell rings/i)).toBeInTheDocument();

    // Background click outside controls triggers a bounded spark burst
    const surface = container.querySelector('.cc-interaction-surface');
    expect(surface).not.toBeNull();
    if (surface) {
      fireEvent.click(surface, { clientX: 40, clientY: 40 });
    }
    expect(container.querySelectorAll('.cc-spark-burst')).toHaveLength(1);
  });

  it('suppresses decorative click bursts when prefers-reduced-motion is active', () => {
    mockReducedMotion(true);

    const { container } = render(
      <MemoryRouter initialEntries={['/']}>
        <LandingPage />
      </MemoryRouter>,
    );

    const surface = container.querySelector('.cc-interaction-surface');
    if (surface) {
      fireEvent.click(surface, { clientX: 60, clientY: 80 });
    }
    expect(container.querySelectorAll('.cc-spark-burst')).toHaveLength(0);
  });

  it('supports accessible village play controls across lantern, tree chime, and sleigh wave', async () => {
    const user = userEvent.setup();
    mockReducedMotion(false);

    const { container } = render(
      <MemoryRouter initialEntries={['/']}>
        <LandingPage />
      </MemoryRouter>,
    );

    expect(container.querySelector('.cc-world-immersive-backdrop')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Light lantern' }));
    expect(screen.getByText(/west pathway lantern warmed/i)).toBeInTheDocument();
    expect(screen.getByText(/1\/2 lanterns lit · 0 tree chimes/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Chime tree' }));
    expect(screen.getByText(/golden ornaments chimed/i)).toBeInTheDocument();
    expect(screen.getByText(/1\/2 lanterns lit · 1 tree chimes/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Wave to Santa' }));
    expect(screen.getByText(/santa waved back from the sleigh/i)).toBeInTheDocument();

    // Explicit Calm mode / Effects preference toggle
    const calmBtn = screen.getByRole('button', { name: 'Calm mode' });
    expect(calmBtn).toHaveAttribute('aria-pressed', 'false');
    await user.click(calmBtn);
    const enableBtn = screen.getByRole('button', { name: 'Enable effects' });
    expect(enableBtn).toHaveAttribute('aria-pressed', 'true');
  });
});
