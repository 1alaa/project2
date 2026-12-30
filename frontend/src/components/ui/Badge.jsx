import { cn } from '../../utils/format.js';
import { useLanguage } from '../../context/LanguageContext.jsx';

const STYLES = {
  paid: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  active: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  sent: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  unpaid: 'bg-amber-50 text-amber-800 border-amber-200',
  mocked: 'bg-slate-100 text-slate-700 border-slate-200',
  suspended: 'bg-red-50 text-red-800 border-red-200',
  failed: 'bg-red-50 text-red-800 border-red-200',
  none: 'bg-slate-100 text-slate-600 border-slate-200',
  admin: 'bg-slate-900 text-white border-slate-900',
  subscriber: 'bg-slate-100 text-slate-700 border-slate-200',
  fixed: 'bg-slate-100 text-slate-700 border-slate-200',
  metered: 'bg-sky-50 text-sky-800 border-sky-200',
  actual: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  estimated: 'bg-amber-50 text-amber-800 border-amber-200',
  rollover: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  replacement: 'bg-purple-50 text-purple-800 border-purple-200',
};

const LABELS = {
  admin: 'Admin',
  subscriber: 'Subscriber',
  paid: 'Paid',
  unpaid: 'Unpaid',
  active: 'Active',
  suspended: 'Suspended',
  none: 'No Plan',
  sent: 'Sent',
  mocked: 'Mocked',
  failed: 'Failed',
  bill_generated: 'Bill Generated',
  bill_paid: 'Bill Paid',
  fixed: 'Fixed',
  metered: 'Metered',
  actual: 'Actual',
  estimated: 'Estimated',
  rollover: 'Rollover',
  replacement: 'Replaced',
  partial: 'Partial',
};

export function Badge({ status, children, className = '' }) {
  const { t } = useLanguage();
  const key = String(status || '').toLowerCase();
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold tracking-tight leading-4 whitespace-nowrap',
        STYLES[key] || 'bg-slate-100 text-slate-700 border-slate-200',
        className
      )}
    >
      {children || t(LABELS[key] || status)}
    </span>
  );
}
