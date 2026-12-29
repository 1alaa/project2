import { Printer, Zap } from 'lucide-react';
import { APP_NAME } from '../../utils/constants.js';
import { formatBillingMonth, formatCurrency, formatDateTime } from '../../utils/format.js';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { Modal } from '../ui/Modal.jsx';

export function ReceiptModal({ bill, onClose }) {
  if (!bill) return null;

  const invoiceNo = `INV-${String(bill.billing_month || '').replace('-', '')}-${String(bill.id).padStart(4, '0')}`;

  return (
    <Modal open={Boolean(bill)} onClose={onClose} title="Billing Receipt" size="md">
      <div className="printable-receipt space-y-5">
        <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-slate-900 text-white">
              <Zap className="h-4 w-4" />
            </div>
            <div>
              <div className="text-base font-bold text-slate-900">{APP_NAME}</div>
              <div className="text-xs text-slate-500">Generator &amp; Electricity Billing Statement</div>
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
              Billed To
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
              Billing Details
            </div>
            <div className="text-xs text-slate-600">
              Period:{' '}
              <span className="font-semibold text-slate-900 tabular">
                {formatBillingMonth(bill.billing_month)} ({bill.billing_month})
              </span>
            </div>
            <div className="text-xs text-slate-600">
              Issued:{' '}
              <span className="font-medium text-slate-900">{formatDateTime(bill.created_at)}</span>
            </div>
            <div className="text-xs text-slate-600">
              Paid At:{' '}
              <span className="font-medium text-slate-900">
                {bill.paid_at ? formatDateTime(bill.paid_at) : 'Pending'}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-md border border-line overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Description</th>
                <th className="px-4 py-2.5">Plan</th>
                <th className="px-4 py-2.5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-line">
                <td className="px-4 py-3 font-medium text-slate-900">
                  Monthly Generator Subscription — {formatBillingMonth(bill.billing_month)}
                </td>
                <td className="px-4 py-3 font-mono text-xs text-slate-700">{bill.ampere_plan}</td>
                <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular">
                  {formatCurrency(bill.amount_due)}
                </td>
              </tr>
            </tbody>
            <tfoot className="bg-slate-50 border-t border-line">
              <tr>
                <td colSpan={2} className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Total {bill.payment_status === 'paid' ? 'Paid' : 'Due'}
                </td>
                <td className="px-4 py-3 text-right font-mono text-base font-bold text-slate-900 tabular">
                  {formatCurrency(bill.amount_due)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        <p className="text-[11px] text-slate-400 text-center">
          Computer-generated statement from {APP_NAME}. Keep this receipt for your records.
        </p>
      </div>

      <div className="no-print mt-5 flex items-center justify-end gap-2 border-t border-line pt-4">
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
        <Button onClick={() => window.print()}>
          <Printer className="h-4 w-4" />
          Print / Save PDF
        </Button>
      </div>
    </Modal>
  );
}
