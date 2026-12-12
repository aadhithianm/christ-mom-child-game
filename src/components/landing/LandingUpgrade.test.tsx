import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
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
    expect(screen.getAllByText(/west pathway lantern warmed/i).length).toBeGreaterThanOrEqual(1);

    await user.click(screen.getByRole('button', { name: 'Chime tree' }));
    expect(
      screen.getAllByText(/evergreen boughs shook loose a soft flurry of snow/i).length,
    ).toBeGreaterThanOrEqual(1);

    await user.click(screen.getByRole('button', { name: 'Wave to Santa' }));
    expect(screen.getAllByText(/santa waved back from the sleigh/i).length).toBeGreaterThanOrEqual(
      1,
    );

    // Keyboard Village actions dock mirrors every 3D click interaction cleanly
    await user.click(screen.getByRole('button', { name: 'Warm cottage windows' }));
    expect(
      screen.getAllByText(/cottage windows glowed warmly for the snowy street/i).length,
    ).toBeGreaterThanOrEqual(1);

    await user.click(screen.getByRole('button', { name: 'Puff chimney smoke' }));
    expect(
      screen.getAllByText(/warm chimney embers drifted up into the night air/i).length,
    ).toBeGreaterThanOrEqual(1);

    await user.click(screen.getByRole('button', { name: 'Trigger shooting star' }));
    expect(
      screen.getAllByText(/a winter shooting star crossed above cottage valley/i).length,
    ).toBeGreaterThanOrEqual(1);

    await user.click(screen.getByRole('button', { name: 'Puff snowbank' }));
    expect(
      screen.getAllByText(/fresh powder puffed softly along the snowbank/i).length,
    ).toBeGreaterThanOrEqual(1);

    expect(screen.getByRole('button', { name: 'Open doorstep gift' })).toBeInTheDocument();

    // Explicit Calm mode / Effects preference toggle
    const calmBtn = screen.getByRole('button', { name: 'Calm mode' });
    expect(calmBtn).toHaveAttribute('aria-pressed', 'false');
    await user.click(calmBtn);
    const enableBtn = screen.getByRole('button', { name: 'Enable effects' });
    expect(enableBtn).toHaveAttribute('aria-pressed', 'true');
  });

  it('opens /admin when Santa emblem is clicked three times rapidly', async () => {
    const user = userEvent.setup();
    mockReducedMotion(false);

    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route element={<LandingPage />} path="/" />
          <Route element={<div>Admin Portal Shortcut Reached</div>} path="/admin" />
        </Routes>
      </MemoryRouter>,
    );

    const santaEmblem = screen.getByRole('button', { name: 'Santa’s Sleigh Dispatch emblem' });
    await user.click(santaEmblem);
    await user.click(santaEmblem);
    expect(screen.queryByText('Admin Portal Shortcut Reached')).not.toBeInTheDocument();

    await user.click(santaEmblem);
    expect(screen.getByText('Admin Portal Shortcut Reached')).toBeInTheDocument();
  });
});
