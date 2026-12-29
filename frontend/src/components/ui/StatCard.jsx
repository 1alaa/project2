import { cn } from '../../utils/format.js';

export function StatCard({ label, value, sublabel, icon: Icon, tone = 'default' }) {
  const toneClasses = {
    default: 'text-slate-900',
    success: 'text-emerald-700',
    warning: 'text-amber-700',
    danger: 'text-red-700',
  };

  return (
    <div className="rounded-lg border border-line bg-surface p-4 shadow-xs flex flex-col justify-between gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          {label}
        </span>
        {Icon && (
          <span className="flex h-7 w-7 items-center justify-center rounded-md border border-line bg-slate-50 text-slate-600">
            <Icon className="h-3.5 w-3.5" />
          </span>
        )}
      </div>
      <div>
        <div className={cn('text-2xl font-bold tracking-tight tabular', toneClasses[tone])}>
          {value}
        </div>
        {sublabel && <p className="mt-1 text-xs text-slate-500">{sublabel}</p>}
      </div>
    </div>
  );
}
