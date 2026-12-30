import { useCallback, useEffect, useState } from 'react';
import { ReceiptText, Printer, Loader2 } from 'lucide-react';
import { meApi } from '../../api/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { formatBillingMonth, formatCurrency, formatDateTime } from '../../utils/format.js';
import { PageHeader } from '../../components/layout/AppShell.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Input, Select } from '../../components/ui/FormControls.jsx';
import { EmptyState, PaginationBar } from '../../components/ui/Feedback.jsx';
import { ReceiptModal } from '../../components/billing/ReceiptModal.jsx';

export function SubscriberBillsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const { t } = useLanguage();
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total_pages: 1, total: 0 });
  const [filters, setFilters] = useState({ payment_status: '', year: '', page: 1 });
  const [loading, setLoading] = useState(true);
  const [receiptBill, setReceiptBill] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await meApi.bills({
        page: filters.page,
        limit: 12,
        payment_status: filters.payment_status || undefined,
        year: /^\d{4}$/.test(filters.year) ? filters.year : undefined,
      });
      setRows(res.data);
      setPagination(res.pagination);
    } catch (err) {
      toast.error(t(err.message));
    } finally {
      setLoading(false);
    }
  }, [filters, toast]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div>
      <PageHeader
        title={t('Bill History')}
        description={t('Complete archive of your monthly generator statements and payment confirmations.')}
      />

      <div className="rounded-lg border border-line bg-surface shadow-xs overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-4">
          <Select
            value={filters.payment_status}
            onChange={(e) => setFilters((f) => ({ ...f, payment_status: e.target.value, page: 1 }))}
            className="w-36"
          >
            <option value="">{t('All Status')}</option>
            <option value="unpaid">{t('Unpaid')}</option>
            <option value="paid">{t('Paid')}</option>
            <option value="partial">{t('Partial')}</option>
          </Select>
          <Input
            type="text"
            placeholder={t('Year (e.g. 2026)')}
            maxLength={4}
            value={filters.year}
            onChange={(e) =>
              setFilters((f) => ({ ...f, year: e.target.value.replace(/\D/g, ''), page: 1 }))
            }
            className="w-36 font-mono text-xs"
          />
          {(filters.payment_status || filters.year) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setFilters({ payment_status: '', year: '', page: 1 })}
            >
              {t('Reset')}
            </Button>
          )}
        </div>

        <div className="overflow-x-auto">
          {loading && rows.length === 0 ? (
            <div className="flex items-center justify-center py-16 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
              {t('Loading bill history...')}
            </div>
          ) : rows.length === 0 ? (
            <EmptyState
              icon={ReceiptText}
              title={t('No bills found')}
              description={t('You have no billing statements matching the selected filters.')}
            />
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-line">
                <tr>
                  <th className="px-4 py-3">{t('Billing Month')}</th>
                  <th className="px-4 py-3">{t('Plan')}</th>
                  <th className="px-4 py-3 text-right">{t('Amount Due')}</th>
                  <th className="px-4 py-3">{t('Status')}</th>
                  <th className="px-4 py-3">{t('Paid At')}</th>
                  <th className="px-4 py-3 text-right">{t('Receipt')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((bill) => (
                  <tr key={bill.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">
                        {formatBillingMonth(bill.billing_month)}
                      </div>
                      <div className="font-mono text-[11px] text-slate-400">
                        {bill.billing_month}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-700">
                      {bill.ampere_plan || '—'}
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
                        {t('Print Receipt')}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <PaginationBar
          page={pagination.page}
          totalPages={pagination.total_pages}
          total={pagination.total}
          onPageChange={(page) => setFilters((f) => ({ ...f, page }))}
        />
      </div>

      <ReceiptModal bill={receiptBill} onClose={() => setReceiptBill(null)} />
    </div>
  );
}
