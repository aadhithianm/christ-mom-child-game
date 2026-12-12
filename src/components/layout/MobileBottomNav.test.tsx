import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as registrationApi from '../../lib/registrationApi';
import { AuthContext, type AuthContextValue } from '../../lib/authContext';
import { MobileBottomNav } from './MobileBottomNav';

function renderMobileNav(route: string, auth: AuthContextValue) {
  return render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={[route]}>
        <div>
          <label htmlFor="sample-input">Sample field</label>
          <input id="sample-input" type="text" />
          <MobileBottomNav />
        </div>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

const GUEST_AUTH: AuthContextValue = {
  status: 'unauthenticated',
  session: null,
  profile: null,
  refreshProfile: () => Promise.resolve(null),
  signOut: () => Promise.resolve(),
};

describe('MobileBottomNav (Prompt 03)', () => {
  afterEach(() => {
    window.sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('shows Home, Register, and Dashboard for guests when registration is open', async () => {
    vi.spyOn(registrationApi, 'fetchPublicEventStatus').mockResolvedValue({
      eventName: 'Christmas Child 2026',
      registrationOpen: true,
      participantsFrozen: false,
      assignmentsLocked: false,
      revealAtUtc: null,
      timezone: 'Asia/Kolkata',
      revealActivatedAt: null,
    });

    renderMobileNav('/register', GUEST_AUTH);

    const nav = screen.getByRole('navigation', { name: 'Primary mobile navigation' });
    expect(nav).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByRole('link', { name: 'Register' })).toHaveAttribute(
        'aria-current',
        'page',
      );
    });
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/dashboard');
  });

  it('hides Register when registration is closed and swaps to student destinations when authenticated', async () => {
    vi.spyOn(registrationApi, 'fetchPublicEventStatus').mockResolvedValue({
      eventName: 'Christmas Child 2026',
      registrationOpen: false,
      participantsFrozen: true,
      assignmentsLocked: true,
      revealAtUtc: null,
      timezone: 'Asia/Kolkata',
      revealActivatedAt: null,
    });

    const guestClosed = renderMobileNav('/', GUEST_AUTH);
    await waitFor(() => {
      expect(screen.queryByRole('link', { name: 'Register' })).not.toBeInTheDocument();
    });
    expect(screen.getByRole('link', { name: 'Reveal' })).toHaveAttribute('href', '/reveal');
    guestClosed.unmount();

    renderMobileNav('/dashboard', {
      status: 'authenticated',
      session: { access_token: 'jwt' } as AuthContextValue['session'],
      profile: {
        studentId: 'stu-1',
        regNo: '24CS001',
        fullName: 'Ananya Rao',
        email: 'ananya@campus.edu',
        maskedEmail: 'a****a@campus.edu',
        isLocked: true,
        emailVerified: true,
        emailVerifiedAt: '2026-12-10T09:00:00Z',
        registeredAt: '2026-12-10T08:50:00Z',
        eventName: 'Christmas Child 2026',
        registrationOpen: false,
        participantsFrozen: true,
        assignmentsLocked: true,
        revealAtUtc: null,
        timezone: 'Asia/Kolkata',
        revealActivatedAt: null,
      },
      refreshProfile: () => Promise.resolve(null),
      signOut: () => Promise.resolve(),
    });

    expect(screen.queryByRole('link', { name: 'Register' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'My Child' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Reveal' })).toHaveAttribute('href', '/reveal');
  });

  it('never renders on /admin routes and hides while virtual-keyboard inputs hold focus', async () => {
    vi.spyOn(registrationApi, 'fetchPublicEventStatus').mockResolvedValue(null);

    const adminRender = renderMobileNav('/admin/students', GUEST_AUTH);
    expect(
      screen.queryByRole('navigation', { name: 'Primary mobile navigation' }),
    ).not.toBeInTheDocument();
    adminRender.unmount();

    renderMobileNav('/register', GUEST_AUTH);
    expect(
      screen.getByRole('navigation', { name: 'Primary mobile navigation' }),
    ).toBeInTheDocument();

    const input = screen.getByLabelText('Sample field');
    act(() => {
      fireEvent.focusIn(input);
    });
    expect(
      screen.queryByRole('navigation', { name: 'Primary mobile navigation' }),
    ).not.toBeInTheDocument();

    act(() => {
      fireEvent.focusOut(input);
    });
    await waitFor(() => {
      expect(
        screen.getByRole('navigation', { name: 'Primary mobile navigation' }),
      ).toBeInTheDocument();
    });
  });

  it('shows More button when overflow links exist and omits More while loading', async () => {
    const user = userEvent.setup();
    vi.spyOn(registrationApi, 'fetchPublicEventStatus').mockResolvedValue(null);

    const loadingRender = renderMobileNav('/', {
      ...GUEST_AUTH,
      status: 'loading',
    });
    expect(screen.queryByRole('button', { name: 'More destinations' })).not.toBeInTheDocument();
    loadingRender.unmount();

    renderMobileNav('/', GUEST_AUTH);
    const moreBtn = screen.getByRole('button', { name: 'More destinations' });
    expect(moreBtn).toHaveAttribute('aria-expanded', 'false');

    await user.click(moreBtn);
    expect(moreBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('link', { name: 'Registration Status' })).toHaveAttribute(
      'href',
      '/register/status',
    );
    expect(screen.getByRole('link', { name: 'Reveal' })).toHaveAttribute('href', '/reveal');

    await user.keyboard('{Escape}');
    expect(moreBtn).toHaveAttribute('aria-expanded', 'false');
  });
});
