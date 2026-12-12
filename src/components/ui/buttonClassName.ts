export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonClassNameOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  loading?: boolean;
  className?: string;
}

export function buttonClassName({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  loading = false,
  className,
}: ButtonClassNameOptions = {}): string {
  const classes = [
    'cc-button',
    `cc-button--${variant}`,
    `cc-button--${size}`,
    fullWidth ? 'cc-button--full' : '',
    loading ? 'cc-button--loading' : '',
    className ?? '',
  ];

  return classes.filter(Boolean).join(' ');
}
