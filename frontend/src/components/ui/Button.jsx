import { Loader2 } from 'lucide-react';
import { cn } from '../../utils/format.js';

const VARIANT_CLASSES = {
  primary: 'bg-slate-900 text-white hover:bg-slate-800 border border-slate-900 shadow-xs',
  secondary: 'bg-white text-slate-900 hover:bg-slate-50 border border-slate-300 shadow-xs',
  danger: 'bg-red-600 text-white hover:bg-red-700 border border-red-600 shadow-xs',
  success: 'bg-emerald-700 text-white hover:bg-emerald-800 border border-emerald-700 shadow-xs',
  ghost: 'bg-transparent text-slate-700 hover:bg-slate-100 border border-transparent',
};

const SIZE_CLASSES = {
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-9 px-3.5 text-sm gap-2',
  lg: 'h-10 px-4 text-sm gap-2',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  className = '',
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center rounded-md font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-slate-900/15 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className
      )}
      {...props}
    >
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {children}
    </button>
  );
}
