import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Zap,
  DollarSign,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  Printer,
  Loader2,
} from 'lucide-react';
import { meApi } from '../../api/index.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { formatBillingMonth, formatCurrency, formatDate } from '../../utils/format.js';
import { PageHeader } from '../../components/layout/AppShell.jsx';
import { StatCard } from '../../components/ui/StatCard.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { ReceiptModal } from '../../components/billing/ReceiptModal.jsx';

export function SubscriberDashboardPage() {
  const toast = useToast();
  const { t } = useLanguage();
  const [info, setInfo] = useState(null);
  const [recentBills, setRecentBills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [receiptBill, setReceiptBill] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [subRes, billsRes] = await Promise.all([
        meApi.subscription(),
        meApi.bills({ page: 1, limit: 5 }),
      ]);
      setInfo(subRes);
      setRecentBills(billsRes.data);
    } catch (err) {
      toast.error(t(err.message));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin mr-2" />
        {t('Loading your account...')}
      </div>
    );
  }

  const sub = info?.subscription;
  const summary = info?.summary || {};
  const user = info?.user;

  return (
    <div>
      <PageHeader
        title={`${t('Welcome')}, ${user?.full_name || t('Subscriber')}`}
        description={t('View your active generator ampere plan, current balance due, and recent bills.')}
      />

      <div className="space-y-6">
        {/* Subscription Banner */}
        <section className="rounded-lg border border-line bg-white p-5 shadow-xs">
          {sub ? (
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white">
                  <Zap className="h-6 w-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-2xl font-bold tracking-tight text-slate-900">
                      {sub.ampere_plan || t('Meter-based (kWh)')}
                    </span>
                    <Badge status={sub.status} />
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {t('Active since')} {formatDate(sub.start_date)} · {t('Monthly rate')}{' '}
                    <strong className="text-slate-900 tabular">
                      {formatCurrency(sub.monthly_fee)}
                    </strong>
                  </p>
                </div>
              </div>
              <div className="sm:text-right">
                <div className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                  {t('Registered Phone')}
                </div>
                <div className="mt-0.5 font-mono text-sm font-medium text-slate-900">
                  {user?.phone_number}
                </div>
              </div>
            </div>
          ) : (
            <div className="py-4 text-center">
              <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-slate-50 text-slate-500">
                <Zap className="h-5 w-5" />
              </div>
              <h2 className="text-sm font-semibold text-slate-900">
                {t('No Generator Plan Assigned Yet')}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {t('Contact the generator operator to assign your ampere plan (e.g., 5A, 10A, 15A).')}
              </p>
            </div>
          )}
        </section>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard
            label={t('Current Balance Due')}
            value={formatCurrency(summary.balance_due)}
            sublabel={`${summary.unpaid_bills_count ?? 0} ${t('unpaid bill(s)')}`}
            icon={AlertTriangle}
            tone={Number(summary.balance_due) > 0 ? 'warning' : 'success'}
          />
          <StatCard
            label={t('Total Paid')}
            value={formatCurrency(summary.total_paid)}
            sublabel={t('All-time confirmed payments')}
            icon={CheckCircle2}
            tone="success"
          />
          <StatCard
            label={t('Monthly Rate')}
            value={sub ? formatCurrency(sub.monthly_fee) : '—'}
            sublabel={sub ? (sub.ampere_plan ? `${sub.ampere_plan} ${t('subscription')}` : t('Meter-based (kWh)')) : t('No active plan')}
            icon={DollarSign}
          />
        </div>

        {/* Recent Bills */}
        <section className="rounded-lg border border-line bg-surface shadow-xs overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-4 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">{t('Recent Monthly Bills')}</h2>
            <Link
              to="/dashboard/bills"
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-slate-900"
            >
              {t('Full history')} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {recentBills.length === 0 ? (
            <p className="px-4 py-10 text-center text-xs text-slate-500">
              {t('No monthly bills have been issued yet.')}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-line">
                  <tr>
                    <th className="px-4 py-2.5">{t('Month')}</th>
                    <th className="px-4 py-2.5">{t('Plan')}</th>
                    <th className="px-4 py-2.5 text-right">{t('Amount')}</th>
                    <th className="px-4 py-2.5">{t('Status')}</th>
                    <th className="px-4 py-2.5 text-right">{t('Receipt')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {recentBills.map((bill) => (
                    <tr key={bill.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {formatBillingMonth(bill.billing_month)}
                        <span className="ml-1.5 font-mono text-[11px] text-slate-400">
                          {bill.billing_month}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-700">
                        {bill.ampere_plan || '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-slate-900 tabular">
                        {formatCurrency(bill.amount_due)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge status={bill.payment_status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            setReceiptBill({
                              ...bill,
                              subscriber_name: user?.full_name,
                              subscriber_phone: user?.phone_number,
                              subscriber_email: user?.email,
                            })
                          }
                        >
                          <Printer className="h-3.5 w-3.5" />
                          {t('View')}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <ReceiptModal bill={receiptBill} onClose={() => setReceiptBill(null)} />
    </div>
  );
}
