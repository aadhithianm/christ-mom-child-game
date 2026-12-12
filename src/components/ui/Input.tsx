import { forwardRef, useId, type InputHTMLAttributes } from 'react';
import './ui.css';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: string;
  monospace?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    label,
    hint,
    error,
    monospace = false,
    id,
    className,
    required,
    'aria-describedby': ariaDescribedBy,
    'aria-invalid': ariaInvalid,
    ...rest
  },
  ref,
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;

  const describedBy = [ariaDescribedBy, hint ? hintId : '', error ? errorId : '']
    .filter(Boolean)
    .join(' ');

  const inputClasses = [
    'cc-input',
    monospace ? 'cc-input--mono' : '',
    error ? 'cc-input--error' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="cc-field">
      <label className="cc-field__label" htmlFor={inputId}>
        <span>{label}</span>
        {required && (
          <span aria-hidden="true" className="cc-field__required">
            *
          </span>
        )}
      </label>

      <input
        ref={ref}
        aria-describedby={describedBy || undefined}
        aria-invalid={error ? true : ariaInvalid}
        className={inputClasses}
        id={inputId}
        required={required}
        {...rest}
      />

      {hint && (
        <p className="cc-field__hint" id={hintId}>
          {hint}
        </p>
      )}

      {error && (
        <p className="cc-field__error" id={errorId} role="alert">
          <svg
            aria-hidden="true"
            className="cc-field__error-icon"
            fill="none"
            focusable="false"
            viewBox="0 0 20 20"
          >
            <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="1.6" />
            <path
              d="M10 6v4.5M10 13.5v.5"
              stroke="currentColor"
              strokeLinecap="round"
              strokeWidth="1.8"
            />
          </svg>
          <span>{error}</span>
        </p>
      )}
    </div>
  );
});
