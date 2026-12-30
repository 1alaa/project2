import { MessageCircle, Printer, Zap } from 'lucide-react';
import { APP_NAME } from '../../utils/constants.js';
import { formatBillingMonth, formatCurrency, formatDateTime, getCurrencyLabel } from '../../utils/format.js';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { Modal } from '../ui/Modal.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';

export function ReceiptModal({ bill, onClose, canShareWhatsApp = false }) {
  const { t } = useLanguage();
  if (!bill) return null;

  const invoiceNo = `INV-${String(bill.billing_month || '').replace('-', '')}-${String(bill.id).padStart(4, '0')}`;
  const consumptionCost = Number(
    bill.consumption_cost_applied ??
      Number(bill.kwh_consumed || 0) * Number(bill.kwh_rate_applied || 0)
  );
  const paidAmount = Number(bill.paid_amount || 0);
  const outstandingAmount = Math.max(0, Number(bill.amount_due || 0) - paidAmount);
  const whatsappPhone = String(bill.subscriber_phone || '').replace(/\D/g, '');
  const paymentStatusLabel = bill.payment_status
    ? `${bill.payment_status.charAt(0).toUpperCase()}${bill.payment_status.slice(1)}`
    : '';
  const whatsappMessage = [
    `${t('Hello')} ${bill.subscriber_name || ''},`,
    `${t('Your electricity bill for')} ${formatBillingMonth(bill.billing_month)} ${t('is ready')}.`,
    bill.billing_type === 'metered'
      ? `${t('Usage:')} ${Number(bill.kwh_consumed || 0).toFixed(2)} kWh`
      : null,
    `${t('Total due:')} ${formatCurrency(bill.amount_due)}`,
    `${t('Payment status:')} ${t(paymentStatusLabel || '')}`,
  ].filter(Boolean).join('\n');

  return (
    <Modal open={Boolean(bill)} onClose={onClose} title={t('Billing Receipt')} size="md">
      <div className="printable-receipt space-y-5">
        <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-slate-900 text-white">
              <Zap className="h-4 w-4" />
            </div>
            <div>
              <div className="text-base font-bold text-slate-900">{APP_NAME}</div>
              <div className="text-xs text-slate-500">{t('Generator & Electricity Billing Statement')}</div>
            </div>
          </div>
          <div className="text-right">
            <div className="font-mono text-xs font-semibold text-slate-900">{invoiceNo}</div>
            <div className="mt-1">
              <Badge status={bill.payment_status} />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div className="space-y-1">
            <div className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
              {t('Billed To')}
            </div>
            <div className="font-semibold text-slate-900">{bill.subscriber_name || 'Subscriber'}</div>
            {bill.subscriber_phone && (
              <div className="font-mono text-xs text-slate-600">{bill.subscriber_phone}</div>
            )}
            {bill.subscriber_email && (
              <div className="text-xs text-slate-600">{bill.subscriber_email}</div>
            )}
          </div>
          <div className="space-y-1 sm:text-right">
            <div className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
              {t('Billing Details')}
            </div>
            <div className="text-xs text-slate-600">
              {t('Period:')}{' '}
              <span className="font-semibold text-slate-900 tabular">
                {formatBillingMonth(bill.billing_month)} ({bill.billing_month})
              </span>
            </div>
            <div className="text-xs text-slate-600">
              {t('Issued:')}{' '}
              <span className="font-medium text-slate-900">{formatDateTime(bill.created_at)}</span>
            </div>
            <div className="text-xs text-slate-600">
              {t('Paid At:')}{' '}
              <span className="font-medium text-slate-900">
                {bill.paid_at ? formatDateTime(bill.paid_at) : t('Pending')}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-md border border-line overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-2.5">{t('Description')}</th>
                <th className="px-4 py-2.5">{t('Plan')}</th>
                <th className="px-4 py-2.5 text-right">{t('Amount')}</th>
              </tr>
            </thead>
            <tbody>
              {bill.billing_type === 'metered' ? (
                <>
                  <tr className="border-t border-line">
                    <td className="px-4 py-2 font-medium text-slate-900">{t('Meter Number')}</td>
                    <td className="px-4 py-2 font-mono text-xs">{bill.meter_number || '—'} · {bill.ampere_plan || '—'}</td>
                    <td className="px-4 py-2 text-right">—</td>
                  </tr>
                  <tr className="border-t border-line">
                    <td className="px-4 py-2 text-slate-600">{t('Previous Reading')}</td>
                    <td className="px-4 py-2 font-mono text-xs">{Number(bill.previous_reading || 0).toFixed(2)} kWh</td>
                    <td className="px-4 py-2 text-right font-mono text-xs">
                      {t('Current Reading')}: {Number(bill.current_reading || 0).toFixed(2)} kWh
                    </td>
                  </tr>
                  <tr className="border-t border-line">
                    <td className="px-4 py-2 text-slate-600">{t('Price per kWh')}</td>
                    <td className="px-4 py-2 font-mono text-xs">{Number(bill.kwh_rate_applied || 0).toFixed(4)} {getCurrencyLabel()}/kWh</td>
                    <td className="px-4 py-2 text-right">—</td>
                  </tr>
                  <tr className="border-t border-line">
                    <td className="px-4 py-2 text-slate-600">{t('Consumption Cost')}</td>
                    <td className="px-4 py-2 font-mono text-xs">{Number(bill.kwh_consumed || 0).toFixed(2)} kWh × {Number(bill.kwh_rate_applied || 0).toFixed(4)}</td>
                    <td className="px-4 py-2 text-right font-mono text-xs">{formatCurrency(consumptionCost)}</td>
                  </tr>
                  {Number(bill.base_fee_applied || 0) > 0 && (
                    <tr className="border-t border-line">
                      <td className="px-4 py-2 text-slate-600">{t('Fixed Monthly Fee')}</td>
                      <td className="px-4 py-2 font-mono text-xs">{bill.ampere_plan || '—'}</td>
                      <td className="px-4 py-2 text-right font-mono text-xs">{formatCurrency(bill.base_fee_applied)}</td>
                    </tr>
                  )}
                  {Number(bill.arrears_applied) > 0 && (
                    <tr className="border-t border-line">
                      <td className="px-4 py-2 text-slate-600">{t('Arrears')}</td>
                      <td className="px-4 py-2" />
                      <td className="px-4 py-2 text-right font-mono text-xs">{formatCurrency(bill.arrears_applied)}</td>
                    </tr>
                  )}
                </>
              ) : (
                <tr className="border-t border-line">
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {t('Monthly Generator Subscription')} — {formatBillingMonth(bill.billing_month)}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-700">{bill.ampere_plan || '—'}</td>
                  <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular">
                    {formatCurrency(bill.amount_due)}
                  </td>
                </tr>
              )}
            </tbody>
            <tfoot className="bg-slate-50 border-t border-line">
              <tr>
                <td colSpan={2} className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-600">
                  {t('Total')} {t(bill.payment_status === 'paid' ? 'Paid' : 'Due')}
                </td>
                <td className="px-4 py-3 text-right font-mono text-base font-bold text-slate-900 tabular">
                  {formatCurrency(bill.amount_due)}
                </td>
              </tr>
              {paidAmount > 0 && (
                <tr>
                  <td colSpan={2} className="px-4 py-2 text-right text-xs text-slate-600">{t('Paid amount')}</td>
                  <td className="px-4 py-2 text-right font-mono text-xs text-slate-900">{formatCurrency(paidAmount)}</td>
                </tr>
              )}
              {outstandingAmount > 0 && (
                <tr>
                  <td colSpan={2} className="px-4 py-2 text-right text-xs font-semibold text-amber-700">{t('Balance Due')}</td>
                  <td className="px-4 py-2 text-right font-mono text-xs font-semibold text-amber-700">{formatCurrency(outstandingAmount)}</td>
                </tr>
              )}
            </tfoot>
          </table>
        </div>

        <p className="text-[11px] text-slate-400 text-center">
          {t('Computer-generated statement from')} {APP_NAME}. {t('Keep this receipt for your records.')}
        </p>
      </div>

      <div className="no-print mt-5 flex items-center justify-end gap-2 border-t border-line pt-4">
        {canShareWhatsApp && whatsappPhone && (
          <Button
            variant="secondary"
            onClick={() =>
              window.open(
                `https://wa.me/${whatsappPhone}?text=${encodeURIComponent(whatsappMessage)}`,
                '_blank',
                'noopener,noreferrer'
              )
            }
          >
            <MessageCircle className="h-4 w-4" />
            {t('Share on WhatsApp')}
          </Button>
        )}
        <Button variant="secondary" onClick={onClose}>
          {t('Close')}
        </Button>
        <Button onClick={() => window.print()}>
          <Printer className="h-4 w-4" />
          {t('Print / Save PDF')}
        </Button>
      </div>
    </Modal>
  );
}
