import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AdminShell, PageContainer, SantaMessageCard, StudentShell } from './index';

describe('PageContainer', () => {
  it('applies size modifier classes for narrow, default, and wide containers', () => {
    const { rerender } = render(
      <PageContainer size="narrow">
        <p>Registration body</p>
      </PageContainer>,
    );

    expect(screen.getByText('Registration body').parentElement).toHaveClass(
      'cc-page-container',
      'cc-page-container--narrow',
    );

    rerender(
      <PageContainer>
        <p>Default body</p>
      </PageContainer>,
    );
    expect(screen.getByText('Default body').parentElement).toHaveClass(
      'cc-page-container',
      'cc-page-container--default',
    );

    rerender(
      <PageContainer as="section" className="custom-extra" size="wide">
        <p>Wide body</p>
      </PageContainer>,
    );
    const wideContainer = screen.getByText('Wide body').parentElement;
    expect(wideContainer?.tagName).toBe('SECTION');
    expect(wideContainer).toHaveClass(
      'cc-page-container',
      'cc-page-container--wide',
      'custom-extra',
    );
  });
});

describe('SantaMessageCard', () => {
  it('renders message with sleigh/star SVG emblem and dismisses cleanly', async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();

    render(<SantaMessageCard message="Let's get you on the nice list!" onDismiss={onDismiss} />);

    const region = screen.getByRole('complementary', { name: 'Message from Santa' });
    expect(region).toBeInTheDocument();
    expect(screen.getByText('Santa’s Dispatch')).toBeInTheDocument();
    expect(screen.getByText("Let's get you on the nice list!")).toBeInTheDocument();
    expect(region.querySelector('svg')).not.toBeNull();

    await user.click(screen.getByRole('button', { name: 'Dismiss Santa message' }));

    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Let's get you on the nice list!")).not.toBeInTheDocument();
  });

  it('supports non-dismissible and admin variants', () => {
    render(
      <SantaMessageCard
        dismissible={false}
        message="Everything is ready for the big reveal."
        variant="admin"
      />,
    );

    expect(screen.getByText('Holiday Operations Note')).toBeInTheDocument();
    expect(screen.getByText('Everything is ready for the big reveal.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Dismiss Santa message' })).not.toBeInTheDocument();
  });
});

describe('StudentShell', () => {
  it('renders accessible landmarks, wordmark, skip link, and responsive navigation links', () => {
    render(
      <MemoryRouter initialEntries={['/register']}>
        <StudentShell>
          <h1>Register</h1>
        </StudentShell>
      </MemoryRouter>,
    );

    const skipLink = screen.getByRole('link', { name: 'Skip to main content' });
    expect(skipLink).toHaveAttribute('href', '#main-content');

    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Christmas Child' })).toHaveAttribute('href', '/');

    const nav = screen.getByRole('navigation', { name: 'Primary' });
    expect(within(nav).getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    expect(within(nav).getByRole('link', { name: 'Register' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(nav).getByRole('link', { name: 'Dashboard' })).toHaveAttribute(
      'href',
      '/dashboard',
    );
    expect(within(nav).getByRole('link', { name: 'Reveal' })).toHaveAttribute('href', '/reveal');

    const main = screen.getByRole('main');
    expect(main).toHaveAttribute('id', 'main-content');
    expect(main).toHaveAttribute('tabindex', '-1');

    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
  });

  it('respects explicit activeNav prop and toggles mobile navigation menu', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/register/status']}>
        <StudentShell activeNav="register" santaMessage="Check your inbox, my friend!">
          <p>Confirmation details</p>
        </StudentShell>
      </MemoryRouter>,
    );

    const nav = screen.getByRole('navigation', { name: 'Primary' });
    expect(within(nav).getByRole('link', { name: 'Register' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(nav).getByRole('link', { name: 'Home' })).not.toHaveAttribute('aria-current');

    const menuButton = screen.getByRole('button', { name: 'Open navigation menu' });
    expect(menuButton).toHaveAttribute('aria-expanded', 'false');
    await user.click(menuButton);
    expect(screen.getByRole('button', { name: 'Close navigation menu' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(nav).toHaveClass('cc-nav--open');

    await user.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: 'Open navigation menu' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(nav).not.toHaveClass('cc-nav--open');

    await user.click(screen.getByRole('button', { name: 'Dismiss Santa message' }));
    expect(screen.queryByText('Check your inbox, my friend!')).not.toBeInTheDocument();
  });
});

describe('AdminShell', () => {
  it('renders admin identity, all admin navigation links, Student View link, and landmarks', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/admin/students']}>
        <AdminShell santaMessage="Every name matters.">
          <h1>Student Directory</h1>
        </AdminShell>
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: 'Skip to main content' })).toHaveAttribute(
      'href',
      '#main-content',
    );
    expect(screen.getByRole('link', { name: 'Christmas Child · Admin' })).toHaveAttribute(
      'href',
      '/admin',
    );

    const nav = screen.getByRole('navigation', { name: 'Admin navigation' });
    expect(within(nav).getByRole('link', { name: 'Overview' })).toHaveAttribute('href', '/admin');
    expect(within(nav).getByRole('link', { name: 'Students' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(nav).getByRole('link', { name: 'Assignments' })).toHaveAttribute(
      'href',
      '/admin/assignments',
    );
    expect(within(nav).getByRole('link', { name: 'Reveal' })).toHaveAttribute(
      'href',
      '/admin/reveal',
    );
    expect(within(nav).getByRole('link', { name: 'Notifications' })).toHaveAttribute(
      'href',
      '/admin/notifications',
    );
    expect(within(nav).getByRole('link', { name: 'Audit' })).toHaveAttribute(
      'href',
      '/admin/audit',
    );
    expect(within(nav).getByRole('link', { name: 'Student View' })).toHaveAttribute('href', '/');

    const main = screen.getByRole('main');
    expect(main).toHaveAttribute('id', 'main-content');
    expect(main).toHaveAttribute('tabindex', '-1');
    expect(main.querySelector('canvas')).toBeNull();

    expect(screen.getByText('Holiday Operations Note')).toBeInTheDocument();
    expect(screen.getByText('Every name matters.')).toBeInTheDocument();

    const menuButton = screen.getByRole('button', { name: 'Open admin navigation menu' });
    await user.click(menuButton);
    expect(menuButton).toHaveAttribute('aria-expanded', 'true');
    expect(nav).toHaveClass('cc-nav--open');
  });
});
