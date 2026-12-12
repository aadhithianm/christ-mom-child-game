import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Alert, Button, Card, Input, StatePanel, StatusBadge, buttonClassName } from './index';

describe('Button and buttonClassName', () => {
  it('renders a keyboard-accessible button with default type="button"', async () => {
    const user = userEvent.setup();
    const handleClick = vi.fn();

    render(<Button onClick={handleClick}>Find Your Christmas Child</Button>);

    const button = screen.getByRole('button', { name: 'Find Your Christmas Child' });
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveClass('cc-button', 'cc-button--primary', 'cc-button--md');

    await user.click(button);
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('supports variant, size, fullWidth, and loading states', async () => {
    const user = userEvent.setup();
    const handleClick = vi.fn();

    render(
      <Button fullWidth loading onClick={handleClick} size="lg" type="submit" variant="danger">
        Activate Reveal
      </Button>,
    );

    const button = screen.getByRole('button', { name: 'Activate Reveal' });
    expect(button).toHaveAttribute('type', 'submit');
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toBeDisabled();
    expect(button).toHaveClass(
      'cc-button--danger',
      'cc-button--lg',
      'cc-button--full',
      'cc-button--loading',
    );

    const spinner = button.querySelector('svg');
    expect(spinner).toHaveAttribute('aria-hidden', 'true');

    await user.click(button);
    expect(handleClick).not.toHaveBeenCalled();
  });

  it('builds consistent class strings via buttonClassName', () => {
    expect(buttonClassName()).toBe('cc-button cc-button--primary cc-button--md');
    expect(
      buttonClassName({
        variant: 'secondary',
        size: 'sm',
        fullWidth: true,
        className: 'custom-link',
      }),
    ).toBe('cc-button cc-button--secondary cc-button--sm cc-button--full custom-link');
  });
});

describe('Input', () => {
  it('associates label, hint, and error via accessible attributes', async () => {
    const user = userEvent.setup();
    const inputRef = createRef<HTMLInputElement>();

    render(
      <Input
        ref={inputRef}
        error="Enter a valid registration number."
        hint="Format: CC-2026-001"
        label="Registration number"
        monospace
        required
      />,
    );

    const input = screen.getByLabelText(/Registration number/i);
    expect(input).toBeRequired();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveClass('cc-input', 'cc-input--mono', 'cc-input--error');
    expect(inputRef.current).toBe(input);

    const hint = screen.getByText('Format: CC-2026-001');
    const error = screen.getByRole('alert');
    expect(error).toHaveTextContent('Enter a valid registration number.');

    const describedBy = input.getAttribute('aria-describedby') ?? '';
    expect(describedBy).toContain(hint.id);
    expect(describedBy).toContain(error.id);

    await user.type(input, 'REG-104');
    expect(input).toHaveValue('REG-104');
  });

  it('omits aria-invalid when no error is present', () => {
    render(<Input label="Email address" type="email" />);

    const input = screen.getByLabelText('Email address');
    expect(input).not.toHaveAttribute('aria-invalid');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('Card', () => {
  it('renders an accessible region with eyebrow, title, subtitle, and tone classes', () => {
    render(
      <Card
        eyebrow="Registration"
        padding="lg"
        subtitle="Use your university registration number and email."
        title="Join the Exchange"
        tone="elevated"
      >
        <p>Card content</p>
      </Card>,
    );

    const region = screen.getByRole('region', { name: 'Join the Exchange' });
    expect(region).toHaveClass('cc-card', 'cc-card--elevated', 'cc-card--pad-lg');
    expect(screen.getByText('Registration')).toBeInTheDocument();
    expect(
      screen.getByText('Use your university registration number and email.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Card content')).toBeInTheDocument();
  });

  it('supports custom element type, ivory tone, and explicit ariaLabelledBy', () => {
    render(
      <Card ariaLabelledBy="custom-heading" as="article" padding="sm" tone="ivory">
        <h2 id="custom-heading">Gift Note</h2>
      </Card>,
    );

    const article = screen.getByRole('article', { name: 'Gift Note' });
    expect(article).toHaveClass('cc-card--ivory', 'cc-card--pad-sm');
  });
});

describe('Alert', () => {
  it('renders status alerts with non-color cues and optional dismiss action', async () => {
    const user = userEvent.setup();
    const handleDismiss = vi.fn();

    render(
      <Alert
        action={<Button size="sm">Resend link</Button>}
        onDismiss={handleDismiss}
        title="Check your inbox"
        tone="info"
      >
        We sent a verification link to your email address.
      </Alert>,
    );

    const status = screen.getByRole('status');
    expect(status).toHaveClass('cc-alert--info');
    expect(status).toHaveTextContent('Information:');
    expect(screen.getByText('Check your inbox')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Resend link' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Dismiss notification' }));
    expect(handleDismiss).toHaveBeenCalledTimes(1);
  });

  it('uses role="alert" for error alerts without a dismiss button when omitted', () => {
    render(
      <Alert title="Verification failed" tone="error">
        The link has expired.
      </Alert>,
    );

    const alert = screen.getByRole('alert');
    expect(alert).toHaveClass('cc-alert--error');
    expect(alert).toHaveTextContent('Error:');
    expect(screen.queryByRole('button', { name: 'Dismiss notification' })).not.toBeInTheDocument();
  });
});

describe('StatusBadge', () => {
  it.each([
    ['neutral', 'Pending'],
    ['success', 'Verified'],
    ['warning', 'Awaiting reveal'],
    ['error', 'Delivery failed'],
    ['accent', 'Reveal active'],
  ] as const)('renders %s badge with label and hidden semantic icon', (tone, label) => {
    const { container } = render(<StatusBadge label={label} tone={tone} />);

    const badge = container.querySelector(`.cc-badge--${tone}`);
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveTextContent(label);
    expect(badge?.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });
});

describe('StatePanel', () => {
  it('renders loading state with status role and aria-busy', () => {
    render(
      <StatePanel
        description="Checking your verification token."
        state="loading"
        title="Verifying your link"
      />,
    );

    const panel = screen.getByRole('status');
    expect(panel).toHaveAttribute('aria-busy', 'true');
    expect(panel).toHaveClass('cc-state-panel--loading');
    expect(panel).toHaveTextContent('Loading:');
  });

  it('renders empty state with optional action', () => {
    render(
      <StatePanel
        action={<Button variant="secondary">Clear filters</Button>}
        description="No student registrations match the current search."
        state="empty"
        title="No matching registrations"
      />,
    );

    expect(
      screen.getByRole('heading', { level: 2, name: 'No matching registrations' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Clear filters' })).toBeInTheDocument();
  });

  it('renders error state with alert role', () => {
    render(
      <StatePanel
        description="Unable to load event settings right now."
        state="error"
        title="Could not load event"
      />,
    );

    const alert = screen.getByRole('alert');
    expect(alert).toHaveClass('cc-state-panel--error');
    expect(alert).toHaveTextContent('Error:');
  });

  it('renders success state with status role', () => {
    render(
      <StatePanel
        description="Your registration is confirmed and locked."
        state="success"
        title="Registration complete"
      />,
    );

    const status = screen.getByRole('status');
    expect(status).toHaveClass('cc-state-panel--success');
    expect(status).toHaveTextContent('Complete:');
  });

  it('renders disabled state with aria-disabled', () => {
    const { container } = render(
      <StatePanel
        description="Reveal opens once assignments are locked."
        state="disabled"
        title="Reveal locked"
      />,
    );

    const panel = container.querySelector('.cc-state-panel--disabled');
    expect(panel).toHaveAttribute('aria-disabled', 'true');
    expect(panel).toHaveTextContent('Unavailable:');
  });
});
