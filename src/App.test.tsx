import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App, AppRoutes } from './App';

vi.mock('./lib/supabaseClient', () => ({
  isSupabaseConfigured: () => false,
  getSupabaseClient: () => null,
  getSupabaseConfig: () => null,
}));

function renderAtRoute(route: string) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

describe('Application routes and security invariants', () => {
  beforeEach(() => {
    window.location.hash = '';
  });

  it('renders accessible landmarks, state-driven headline, and primary CTA on /', async () => {
    const user = userEvent.setup();
    renderAtRoute('/');

    expect(screen.getByRole('link', { name: /skip to main content/i })).toHaveAttribute(
      'href',
      '#main-content',
    );
    expect(screen.getByRole('banner')).toBeInTheDocument();
    const navToggle = screen.queryByRole('button', { expanded: false });
    if (navToggle) {
      await user.click(navToggle);
    }
    expect(screen.getAllByRole('navigation').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();

    expect(
      screen.getByRole('heading', { level: 1, name: 'A Little Christmas Magic Is Waiting' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Find Your Christmas Child' })).toHaveAttribute(
      'href',
      '/register',
    );

    await user.click(screen.getByRole('button', { name: 'Registration Closed' }));
    expect(
      screen.getByRole('heading', { level: 1, name: 'The Secret Is Being Prepared' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'After Reveal' }));
    expect(
      screen.getByRole('heading', { level: 1, name: 'The Wait Is Over!' }),
    ).toBeInTheDocument();
  });

  it('renders /register with only registration number and email inputs', () => {
    renderAtRoute('/register');

    expect(
      screen.getByRole('heading', { level: 1, name: 'Join the Holiday Exchange' }),
    ).toBeInTheDocument();
    const textboxes = screen.getAllByRole('textbox');
    expect(textboxes).toHaveLength(2);
    expect(screen.getByLabelText(/registration number/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/student name|full name/i)).not.toBeInTheDocument();
  });

  it('renders /register/status and /auth/callback states', async () => {
    const user = userEvent.setup();
    const statusRender = renderAtRoute('/register/status');

    expect(screen.getByRole('heading', { level: 1, name: 'Check Your Email' })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: 'Already Registered?' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send sign-in link' })).toBeInTheDocument();
    statusRender.unmount();

    const callbackRender = renderAtRoute('/auth/callback');
    expect(screen.getByText('Verifying your magic link')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Expired' }));
    expect(screen.getByText('This sign-in link has expired')).toBeInTheDocument();
    callbackRender.unmount();
  });

  it('renders waiting and post-reveal views on /dashboard and /reveal without exposing Mom identity', async () => {
    const user = userEvent.setup();
    const dashboard = renderAtRoute('/dashboard');

    expect(
      screen.getByRole('heading', { name: 'Your Surprise Is Being Prepared' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Post-Reveal Student View' }));
    expect(screen.getByText('Rohan Deshmukh')).toBeInTheDocument();
    expect(screen.getByText('24EC019')).toBeInTheDocument();
    expect(screen.getByText(/your christmas mom remains secret/i)).toBeInTheDocument();
    dashboard.unmount();

    renderAtRoute('/reveal');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Your Christmas Child' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Replay reveal' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Pre-Reveal Locked' }));
    expect(screen.getByText('Your gift is still wrapped')).toBeInTheDocument();
  });

  it.each([
    ['/admin', /winter campus gift exchange 2026/i],
    ['/admin/students', /students & registrations/i],
    ['/admin/assignments', /assignments & cycle lock/i],
    ['/admin/reveal', /schedule & activation/i],
    ['/admin/notifications', /notifications & delivery status/i],
    ['/admin/audit', /operational audit log/i],
  ])('renders admin route %s without assignment mapping columns or exports', (route, heading) => {
    const { container } = renderAtRoute(route);

    expect(screen.getByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();

    const text = container.textContent;
    expect(text).not.toMatch(/assigned mom|assigned child|mom -> child|export assignments/i);
    expect(
      screen.queryByRole('columnheader', { name: /mom|child|pairing/i }),
    ).not.toBeInTheDocument();
  });

  it('renders the not-found route on unknown nested paths and links back home', async () => {
    const user = userEvent.setup();
    renderAtRoute('/nested/unknown/route');

    expect(
      screen.getByRole('heading', { level: 1, name: 'This Winter Trail Has No Destination' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Back to Home' }));

    expect(
      screen.getByRole('heading', { level: 1, name: 'A Little Christmas Magic Is Waiting' }),
    ).toBeInTheDocument();
  });

  it('loads via HashRouter at nested hash routes', () => {
    window.location.hash = '#/nested/missing';
    render(<App />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'This Winter Trail Has No Destination' }),
    ).toBeInTheDocument();
  });
});
