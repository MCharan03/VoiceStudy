import type { ButtonHTMLAttributes, ReactNode } from 'react';
import type { LinkProps } from 'react-router-dom';
import { Link } from 'react-router-dom';
import { cn } from '../../utils/cn';
import { Spinner } from './Spinner';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: ReactNode;
}

const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-[0_14px_30px_-16px_rgba(79,70,229,0.9)] hover:from-indigo-500 hover:to-violet-500 active:from-indigo-700 active:to-violet-700',
  secondary:
    'border border-indigo-200 bg-white text-indigo-800 hover:border-indigo-300 hover:bg-indigo-50',
  ghost: 'text-ink-soft hover:bg-indigo-50 hover:text-indigo-800',
  danger: 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100',
};

const SIZES: Record<Size, string> = {
  sm: 'min-h-9 gap-1.5 px-3 text-sm',
  md: 'min-h-11 gap-2 px-4 text-sm sm:text-[15px]',
  lg: 'min-h-14 gap-2.5 px-6 text-base',
};

interface ButtonStyleOptions {
  variant?: Variant;
  size?: Size;
  className?: string;
}

const baseClasses =
  'inline-flex items-center justify-center rounded-full font-semibold transition duration-150 disabled:cursor-not-allowed disabled:opacity-55';

/** Shared styling for a button or an anchor that acts like a button. */
export const buttonClasses = ({ variant = 'primary', size = 'md', className }: ButtonStyleOptions = {}) =>
  cn(baseClasses, VARIANTS[variant], SIZES[size], className);

export interface ButtonLinkProps extends Omit<LinkProps, 'className'> {
  variant?: Variant;
  size?: Size;
  className?: string;
  icon?: ReactNode;
  children: ReactNode;
}

/**
 * A router link styled exactly like a Button. Used instead of nesting a <button>
 * inside a <Link>, which is invalid markup and unreliable for keyboard users.
 */
export function ButtonLink({
  variant = 'primary',
  size = 'md',
  className,
  icon,
  children,
  ...props
}: ButtonLinkProps) {
  return (
    <Link className={buttonClasses({ variant, size, className })} {...props}>
      {icon}
      {children}
    </Link>
  );
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  className,
  children,
  disabled,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClasses({ variant, size, className })}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <Spinner className="h-4 w-4" /> : icon}
      {children}
    </button>
  );
}
