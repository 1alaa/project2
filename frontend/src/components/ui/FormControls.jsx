import { cn } from '../../utils/format.js';

export function Field({ label, error, hint, required, children, className = '' }) {
  return (
    <label className={cn('block space-y-1.5', className)}>
      {label && (
        <span className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
          {label} {required && <span className="text-red-600">*</span>}
        </span>
      )}
      {children}
      {hint && !error && <span className="block text-xs text-slate-500">{hint}</span>}
      {error && <span className="block text-xs font-medium text-red-600">{error}</span>}
    </label>
  );
}

const inputBase =
  'w-full h-9 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 disabled:bg-slate-50 disabled:text-slate-500';

export function Input({ className = '', ...props }) {
  return <input className={cn(inputBase, className)} {...props} />;
}

export function Select({ className = '', children, ...props }) {
  return (
    <select className={cn(inputBase, 'pr-8', className)} {...props}>
      {children}
    </select>
  );
}
