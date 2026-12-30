import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Loader2, Check, XCircle, Printer, Plus } from 'lucide-react';
import { billsApi, subscribersApi, subscriptionsApi } from '../../api/index.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { AMPERE_PLANS } from '../../utils/constants.js';
import {
  formatBillingMonth,
  formatCurrency,
  formatDate,
  formatDateTime,
  getConfiguredAmpereFee,
  getTodayISO,
} from '../../utils/format.js';
import { PageHeader } from '../../components/layout/AppShell.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Field, Input, Select } from '../../components/ui/FormControls.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { ReceiptModal } from '../../components/billing/ReceiptModal.jsx';

export function SubscriberDetailPage() {
  const { id } = useParams();
  const toast = useToast();
  const { t } = useLanguage();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [receiptBill, setReceiptBill] = useState(null);
  const [planModal, setPlanModal] = useState(false);
  const [planForm, setPlanForm] = useState({
    ampere_plan: '10A',
    monthly_fee: getConfiguredAmpereFee('10A', 65),
    start_date: getTodayISO(),
  });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await subscribersApi.get(id);
      setData(res);
    } catch (err) {
      toast.error(t(err.message));
    } finally {
      setLoading(false);
    }
  }, [id, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleBillStatus = async (bill) => {
    const nextStatus = bill.payment_status === 'paid' ? 'unpaid' : 'paid';
    try {
      await billsApi.updateStatus(bill.id, nextStatus);
      toast.success(`${t('Bill')} ${bill.billing_month} ${t('marked as')} ${t(nextStatus)}.`);
      await load();
    } catch (err) {
      toast.error(t(err.message));
    }
  };

  const toggleSubscriptionStatus = async (sub) => {
    const nextStatus = sub.status === 'active' ? 'suspended' : 'active';
    try {
      await subscriptionsApi.update(sub.id, { status: nextStatus });
      toast.success(`${t('Subscription marked as')} ${t(nextStatus)}.`);
      await load();
    } catch (err) {
      toast.error(t(err.message));
    }
  };

  const handleCreateSubscription = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await subscriptionsApi.create({
        subscriber_id: Number(id),
        ampere_plan: planForm.ampere_plan,
        monthly_fee: Number(planForm.monthly_fee),
        start_date: planForm.start_date,
        status: 'active',
      });
      toast.success(t('Subscription assigned successfully.'));
      setPlanModal(false);
      await load();
    } catch (err) {
      toast.error(t(err.message));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin mr-2" />
        {t('Loading subscriber details...')}
      </div>
    );
  }

  if (!data?.subscriber) {
    return (
      <div className="py-12 text-center">
        <p className="text-sm text-slate-600">{t('Subscriber not found.')}</p>
        <Link to="/admin/subscribers" className="mt-3 inline-block text-sm font-semibold underline">
          {t('Back to Subscribers')}
        </Link>
      </div>
    );
  }

  const { subscriber, subscriptions, bills } = data;
  const activeSub = subscriptions.find((s) => s.status === 'active');

  return (
    <div>
      <Link
        to="/admin/subscribers"
        className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> {t('Back to Subscribers')}
      </Link>

      <PageHeader
        title={subscriber.full_name}
        description={`${subscriber.phone_number}${subscriber.email ? ` · ${subscriber.email}` : ''} · ${t('Joined')} ${formatDate(subscriber.created_at)}`}
        actions={
          !activeSub && (
            <Button onClick={() => setPlanModal(true)}>
              <Plus className="h-4 w-4" />
              {t('Assign Ampere Plan')}
            </Button>
          )
        }
      />

      <div className="space-y-6">
        {/* Subscriptions */}
        <section className="rounded-lg border border-line bg-surface shadow-xs overflow-hidden">
          <div className="border-b border-line px-4 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">{t('Subscriptions')}</h2>
          </div>
          {subscriptions.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-slate-500">
              {t('No subscription assigned yet.')}
            </p>
          ) : (
            <div className="divide-y divide-line">
              {subscriptions.map((sub) => (
                <div
                  key={sub.id}
                  className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-4">
                    <div className="rounded-md border border-line bg-slate-50 px-3 py-1.5 font-mono text-base font-bold text-slate-900">
                      {sub.ampere_plan || '—'}
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-slate-900 tabular">
                        {formatCurrency(sub.monthly_fee)} / {t('month')}
                      </div>
                      <div className="text-xs text-slate-500">
                        {t('Started')} {formatDate(sub.start_date)}
                        {sub.billing_type === 'metered' && (
                          <div className="mt-1 text-[11px] text-slate-500">
                            {t('Meter Number')}: {sub.meter_number || '—'} · {t('Previous Reading')}: {Number(sub.last_meter_reading || 0).toFixed(2)} kWh
                            {Number(sub.previous_balance) > 0 && ` · ${t('Arrears')}: ${formatCurrency(sub.previous_balance)}`}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Badge status={sub.status} />
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => toggleSubscriptionStatus(sub)}
                    >
                      {t(sub.status === 'active' ? 'Suspend' : 'Reactivate')}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Bill History */}
        <section className="rounded-lg border border-line bg-surface shadow-xs overflow-hidden">
          <div className="border-b border-line px-4 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">{t('Bill History')}</h2>
          </div>
          {bills.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-slate-500">
              {t('No bills generated for this subscriber yet.')}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-line">
                  <tr>
                    <th className="px-4 py-2.5">{t('Month')}</th>
                    <th className="px-4 py-2.5">{t('Plan')}</th>
                    <th className="px-4 py-2.5">{t('kWh Used')}</th>
                    <th className="px-4 py-2.5 text-right">{t('Amount')}</th>
                    <th className="px-4 py-2.5">{t('Status')}</th>
                    <th className="px-4 py-2.5">{t('Paid At')}</th>
                    <th className="px-4 py-2.5 text-right">{t('Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {bills.map((bill) => (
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
                      <td className="px-4 py-3 font-mono text-xs text-slate-700">
                        {bill.kwh_consumed === null ? '—' : `${Number(bill.kwh_consumed).toFixed(2)} kWh`}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-slate-900 tabular">
                        {formatCurrency(bill.amount_due)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge status={bill.payment_status} />
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {bill.paid_at ? formatDateTime(bill.paid_at) : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() =>
                              setReceiptBill({
                                ...bill,
                                subscriber_name: subscriber.full_name,
                                subscriber_phone: subscriber.phone_number,
                                subscriber_email: subscriber.email,
                              })
                            }
                          >
                            <Printer className="h-3.5 w-3.5" />
                            {t('Receipt')}
                          </Button>
                          <Button
                            variant={bill.payment_status === 'paid' ? 'secondary' : 'success'}
                            size="sm"
                            onClick={() => toggleBillStatus(bill)}
                          >
                            {bill.payment_status === 'paid' ? (
                              <>
                                <XCircle className="h-3.5 w-3.5" />
                                {t('Mark Unpaid')}
                              </>
                            ) : (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                {t('Mark Paid')}
                              </>
                            )}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <Modal
        open={planModal}
        onClose={() => setPlanModal(false)}
        title={t('Assign Ampere Plan')}
        size="sm"
      >
        <form onSubmit={handleCreateSubscription} className="space-y-4">
          <Field label={t('Ampere Plan')} required>
            <Select
              value={planForm.ampere_plan}
              onChange={(e) => {
                const preset = AMPERE_PLANS.find((p) => p.label === e.target.value);
                setPlanForm((f) => ({
                  ...f,
                  ampere_plan: e.target.value,
                  monthly_fee: preset ? getConfiguredAmpereFee(e.target.value, preset.defaultFee) : f.monthly_fee,
                }));
              }}
            >
              {AMPERE_PLANS.map((p) => (
                <option key={p.label} value={p.label}>
                  {p.label} — {t('Default')} {formatCurrency(getConfiguredAmpereFee(p.label, p.defaultFee))}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('Monthly Fee ($)')} required>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={planForm.monthly_fee}
              onChange={(e) => setPlanForm((f) => ({ ...f, monthly_fee: e.target.value }))}
              required
            />
          </Field>
          <Field label={t('Start Date')} required>
            <Input
              type="date"
              value={planForm.start_date}
              onChange={(e) => setPlanForm((f) => ({ ...f, start_date: e.target.value }))}
              required
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setPlanModal(false)}>
              {t('Cancel')}
            </Button>
            <Button type="submit" loading={saving}>
              {t('Assign Plan')}
            </Button>
          </div>
        </form>
      </Modal>

      <ReceiptModal
        bill={receiptBill}
        onClose={() => setReceiptBill(null)}
        canShareWhatsApp
      />
    </div>
  );
}
