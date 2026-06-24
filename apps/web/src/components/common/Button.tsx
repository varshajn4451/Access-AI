import React from 'react';
import { useAccessibility } from '../../hooks/useAccessibility';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
  type?: 'button' | 'submit' | 'reset';
  children: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  disabled = false,
  ariaLabel,
  type = 'button',
  onClick,
  children,
  className = '',
  ...props
}) => {
  const { engine } = useAccessibility();

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled || isLoading) {
      e.preventDefault();
      return;
    }
    // Trigger named pattern press Confirmation
    engine.haptic.trigger('buttonPress');
    if (onClick) {
      onClick(e);
    }
  };

  const baseStyles =
    'inline-flex items-center justify-center font-bold tracking-wide rounded-lg transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed';

  // Always enforce min touch target of 48px
  const sizeStyles = {
    sm: 'min-h-[48px] min-w-[48px] px-4 py-2 text-xs',
    md: 'min-h-[48px] min-w-[48px] px-5 py-3 text-sm',
    lg: 'min-h-[56px] min-w-[56px] px-6 py-4 text-base',
  };

  const variantStyles = {
    primary: 'bg-accent-primary text-black hover:bg-[#00e077]',
    secondary: 'bg-bg-secondary text-text-primary border border-neutral-800 hover:bg-neutral-850',
    danger: 'bg-error text-white hover:bg-red-600',
    ghost: 'bg-transparent text-text-secondary hover:text-white hover:bg-neutral-900',
  };

  // Resolve aria-label fallback to text children
  let computedAriaLabel = ariaLabel;
  if (!computedAriaLabel && typeof children === 'string') {
    computedAriaLabel = children;
  }

  return (
    <button
      type={type}
      className={`${baseStyles} ${sizeStyles[size]} ${variantStyles[variant]} ${className}`}
      onClick={handleClick}
      disabled={disabled || isLoading}
      aria-disabled={disabled || isLoading}
      aria-label={computedAriaLabel}
      {...props}
    >
      {isLoading ? (
        <svg
          className="animate-spin -ml-1 mr-3 h-5 w-5 text-current"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          role="status"
          aria-label="Loading"
        >
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
          />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
          />
        </svg>
      ) : null}
      {children}
    </button>
  );
};

export default Button;
