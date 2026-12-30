import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  DollarSign,
  AlertTriangle,
  Users,
  Zap,
  Plus,
  ReceiptText,
  ArrowRight,
  Loader2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { adminApi, billsApi } from '../../api/index.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { PageHeader } from '../../components/layout/AppShell.jsx';
import { StatCard } from '../../components/ui/StatCard.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Field, Input } from '../../components/ui/FormControls.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { formatBillingMonth, formatCurrency, getCurrentBillingMonth } from '../../utils/format.js';

export function AdminDashboardPage() {
  const toast = useToast();
  const { t } = useLanguage();
  const [selectedMonth, setSelectedMonth] = useState(getCurrentBillingMonth());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [genOpen, setGenOpen] = useState(false);
  const [genMonth, setGenMonth] = useState(getCurrentBillingMonth());
  const [generating, setGenerating] = useState(false);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.summary(selectedMonth);
      setData(res);
    } catch (err) {
      toast.error(t(err.message));
    } finally {
      setLoading(false);
    }
  }, [selectedMonth, toast]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const handleGenerateBills = async (e) => {
    e.preventDefault();
    setGenerating(true);
    try {
      const res = await billsApi.generateMonthly(genMonth);
      toast.success(
        `${t('Generated')} ${res.created_count} ${t('bill(s) for')} ${genMonth} (${res.skipped_count} ${t('already existed')}).`
      );
      setGenOpen(false);
      await loadSummary();
    } catch (err) {
      toast.error(t(err.message));
    } finally {
      setGenerating(false);
    }
  };

  const metrics = data?.metrics || {};
  const chartData = (data?.monthly_trend || []).map((row) => ({
    month: formatBillingMonth(row.billing_month),
    [t('Collected')]: Number(row.collected || 0),
    [t('Unpaid')]: Number(row.unpaid || 0),
  }));

  return (
    <div>
      <PageHeader
        title={t('Operations Overview')}
        description={t('Monitor revenue, unpaid balances, active subscriptions, and generator load.')}
        actions={
          <>
            <Input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="w-40 font-mono text-xs"
              aria-label={t('Billing Month')}
            />
            <Button variant="secondary" onClick={() => { setGenMonth(selectedMonth); setGenOpen(true); }}>
              <ReceiptText className="h-4 w-4" />
              {t('Generate Monthly Bills')}
            </Button>
            <Link to="/admin/subscribers">
              <Button>
                <Plus className="h-4 w-4" />
                {t('Add Subscriber')}
              </Button>
            </Link>
          </>
        }
      />

      {loading && !data ? (
        <div className="flex items-center justify-center py-20 text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin mr-2" />
          {t('Loading dashboard summary...')}
        </div>
      ) : (
        <div className="space-y-6">
          {/* KPI Row */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard
              label={t('Total Revenue')}
              value={formatCurrency(metrics.total_revenue)}
              sublabel={`${formatCurrency(metrics.month_revenue)} ${t('collected in')} ${formatBillingMonth(selectedMonth)}`}
              icon={DollarSign}
              tone="success"
            />
            <StatCard
              label={t('Unpaid Balance')}
              value={formatCurrency(metrics.total_unpaid_amount)}
              sublabel={`${metrics.unpaid_bills_count ?? 0} ${t('unpaid bill(s) overall')}`}
              icon={AlertTriangle}
              tone={metrics.unpaid_bills_count > 0 ? 'warning' : 'default'}
            />
            <StatCard
              label={t('Active Subscribers')}
              value={metrics.active_subscribers ?? 0}
              sublabel={`${metrics.total_subscribers ?? 0} ${t('total')} · ${metrics.suspended_subscriptions ?? 0} ${t('Suspended')}`}
              icon={Users}
            />
            <StatCard
              label={t('Active Load')}
              value={`${metrics.total_active_amperes ?? 0} A`}
              sublabel={t('Total subscribed generator capacity')}
              icon={Zap}
            />
            <StatCard
              label={t('Total kWh consumed')}
              value={`${Number(metrics.month_kwh_consumed || 0).toLocaleString()} kWh`}
              sublabel={formatBillingMonth(selectedMonth)}
              icon={Zap}
            />
            <StatCard
              label={t('Expected this month')}
              value={formatCurrency(metrics.month_expected_revenue)}
              sublabel={`${t('Collected')}: ${formatCurrency(metrics.month_collected)} · ${t('Pending')}: ${formatCurrency(metrics.month_pending_amount)}`}
              icon={DollarSign}
            />
          </div>

          {/* Chart & Recent Bills */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
            <section className="lg:col-span-3 rounded-lg border border-line bg-surface p-5 shadow-xs">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">{t('Revenue vs. Unpaid Trend')}</h2>
                  <p className="text-xs text-slate-500">{t('Last 6 billing months')}</p>
                </div>
              </div>
              {chartData.length === 0 ? (
                <div className="flex h-64 items-center justify-center text-xs text-slate-400">
                  {t('No billing history yet. Generate monthly bills to populate this chart.')}
                </div>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                      <XAxis
                        dataKey="month"
                        tick={{ fontSize: 11, fill: '#64748B' }}
                        axisLine={{ stroke: '#E2E8F0' }}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: '#64748B' }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) => formatCurrency(v)}
                      />
                      <Tooltip
                        cursor={{ fill: '#F8FAFC' }}
                        contentStyle={{
                          borderRadius: '6px',
                          border: '1px solid #E2E8F0',
                          fontSize: '12px',
                        }}
                        formatter={(value) => formatCurrency(value)}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                      <Bar dataKey={t('Collected')} fill="#0F172A" radius={[3, 3, 0, 0]} maxBarSize={36} />
                      <Bar dataKey={t('Unpaid')} fill="#D97706" radius={[3, 3, 0, 0]} maxBarSize={36} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            <section className="lg:col-span-2 rounded-lg border border-line bg-surface shadow-xs flex flex-col">
              <div className="flex items-center justify-between border-b border-line px-4 py-3.5">
                <h2 className="text-sm font-semibold text-slate-900">{t('Recent Bills')}</h2>
                <Link
                  to="/admin/bills"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-slate-900"
                >
                  {t('View all')} <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="divide-y divide-line flex-1">
                {(data?.recent_bills || []).length === 0 ? (
                  <p className="px-4 py-8 text-center text-xs text-slate-400">
                    {t('No bills issued yet.')}
                  </p>
                ) : (
                  data.recent_bills.slice(0, 6).map((bill) => (
                    <div
                      key={bill.id}
                      className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium text-slate-900">
                          {bill.subscriber_name}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {bill.billing_month} · {bill.ampere_plan || '—'}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono text-xs font-semibold text-slate-900 tabular">
                          {formatCurrency(bill.amount_due)}
                        </div>
                        <Badge status={bill.payment_status} className="mt-0.5" />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        </div>
      )}

      <Modal
        open={genOpen}
        onClose={() => setGenOpen(false)}
        title={t('Generate Monthly Bills')}
        description={t('Creates an unpaid bill for every active subscription that does not yet have a bill for the selected month.')}
        size="sm"
      >
        <form onSubmit={handleGenerateBills} className="space-y-4">
          <Field label={t('Billing Month')} required>
            <Input
              type="month"
              value={genMonth}
              onChange={(e) => setGenMonth(e.target.value)}
              required
            />
          </Field>
          <p className="text-xs text-slate-500 bg-slate-50 border border-line rounded-md p-3">
            This operation is <strong>idempotent</strong>: existing bills for {genMonth} are
            automatically skipped, and notifications are logged for newly issued bills.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setGenOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={generating}>
              Run Generation
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
