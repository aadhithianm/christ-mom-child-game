import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { App, AppRoutes } from './App';

describe('Application foundation shell', () => {
  beforeEach(() => {
    window.location.hash = '';
  });

  it('renders accessible landmarks and home content at the root route', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: 'Skip to main content' })).toHaveAttribute(
      'href',
      '#main-content',
    );
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Primary' })).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: 'A Little Christmas Magic Is Waiting' }),
    ).toBeInTheDocument();
  });

  it('renders the not-found route on unknown nested paths and links back home', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/nested/unknown/route']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole('heading', { level: 1, name: 'This Winter Trail Has No Destination' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Back to Home' }));

    expect(
      screen.getByRole('heading', { level: 1, name: 'A Little Christmas Magic Is Waiting' }),
    ).toBeInTheDocument();
  });

  it('loads via HashRouter at root and nested hash routes', () => {
    window.location.hash = '#/nested/missing';
    render(<App />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'This Winter Trail Has No Destination' }),
    ).toBeInTheDocument();
  });
});
