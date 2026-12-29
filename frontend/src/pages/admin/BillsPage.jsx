import { useCallback, useEffect, useState } from 'react';
import {
  Search,
  ReceiptText,
  Plus,
  Check,
  XCircle,
  Printer,
  Trash2,
  Loader2,
} from 'lucide-react';
import { billsApi, subscriptionsApi } from '../../api/index.js';
import { useToast } from '../../context/ToastContext.jsx';
import {
  formatBillingMonth,
  formatCurrency,
  formatDateTime,
  getCurrentBillingMonth,
} from '../../utils/format.js';
import { PageHeader } from '../../components/layout/AppShell.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Field, Input, Select } from '../../components/ui/FormControls.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { ConfirmDialog, EmptyState, PaginationBar } from '../../components/ui/Feedback.jsx';
import { ReceiptModal } from '../../components/billing/ReceiptModal.jsx';

export function BillsPage() {
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total_pages: 1, total: 0 });
  const [filters, setFilters] = useState({ search: '', month: '', payment_status: '', page: 1 });
  const [loading, setLoading] = useState(true);

  const [genOpen, setGenOpen] = useState(false);
  const [genMonth, setGenMonth] = useState(getCurrentBillingMonth());
  const [generating, setGenerating] = useState(false);

  const [singleOpen, setSingleOpen] = useState(false);
  const [activeSubs, setActiveSubs] = useState([]);
  const [singleForm, setSingleForm] = useState({
    subscription_id: '',
    billing_month: getCurrentBillingMonth(),
    amount_due: '',
  });
  const [creatingSingle, setCreatingSingle] = useState(false);

  const [receiptBill, setReceiptBill] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadBills = useCallback(async () => {
    setLoading(true);
    try {
      const res = await billsApi.list({
        page: filters.page,
        limit: 15,
        search: filters.search || undefined,
        month: filters.month || undefined,
        payment_status: filters.payment_status || undefined,
      });
      setRows(res.data);
      setPagination(res.pagination);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [filters, toast]);

  useEffect(() => {
    const timer = setTimeout(loadBills, 200);
    return () => clearTimeout(timer);
  }, [loadBills]);

  const handleBulkGenerate = async (e) => {
    e.preventDefault();
    setGenerating(true);
    try {
      const res = await billsApi.generateMonthly(genMonth);
      toast.success(
        `Generated ${res.created_count} new bill(s) for ${genMonth} (${res.skipped_count} skipped).`
      );
      setGenOpen(false);
      await loadBills();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setGenerating(false);
    }
  };

  const openSingleBill = async () => {
    setSingleOpen(true);
    setSingleForm({ subscription_id: '', billing_month: getCurrentBillingMonth(), amount_due: '' });
    try {
      const res = await subscriptionsApi.list({ status: 'active', limit: 100 });
      setActiveSubs(res.data);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleCreateSingle = async (e) => {
    e.preventDefault();
    setCreatingSingle(true);
    try {
      const payload = {
        subscription_id: Number(singleForm.subscription_id),
        billing_month: singleForm.billing_month,
      };
      if (singleForm.amount_due !== '') {
        payload.amount_due = Number(singleForm.amount_due);
      }
      await billsApi.create(payload);
      toast.success('Bill issued and notification triggered.');
      setSingleOpen(false);
      await loadBills();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setCreatingSingle(false);
    }
  };

  const toggleStatus = async (bill) => {
    const nextStatus = bill.payment_status === 'paid' ? 'unpaid' : 'paid';
    try {
      await billsApi.updateStatus(bill.id, nextStatus);
      toast.success(
        `Bill #${bill.id} marked as ${nextStatus}${nextStatus === 'paid' ? ' (confirmation logged).' : '.'}`
      );
      await loadBills();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await billsApi.remove(deleteTarget.id);
      toast.success('Bill deleted.');
      setDeleteTarget(null);
      await loadBills();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Monthly Bills"
        description="Generate bills for active subscriptions, record payments, and print receipts."
        actions={
          <>
            <Button variant="secondary" onClick={openSingleBill}>
              <Plus className="h-4 w-4" />
              Single Bill
            </Button>
            <Button onClick={() => setGenOpen(true)}>
              <ReceiptText className="h-4 w-4" />
              Generate Monthly Bills
            </Button>
          </>
        }
      />

      <div className="rounded-lg border border-line bg-surface shadow-xs overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Search subscriber or phone..."
              value={filters.search}
              onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value, page: 1 }))}
              className="pl-9"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="month"
              value={filters.month}
              onChange={(e) => setFilters((f) => ({ ...f, month: e.target.value, page: 1 }))}
              className="w-40 font-mono text-xs"
              aria-label="Filter by month"
            />
            <Select
              value={filters.payment_status}
              onChange={(e) => setFilters((f) => ({ ...f, payment_status: e.target.value, page: 1 }))}
              className="w-32"
            >
              <option value="">All Status</option>
              <option value="unpaid">Unpaid</option>
              <option value="paid">Paid</option>
            </Select>
            {(filters.month || filters.payment_status || filters.search) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setFilters({ search: '', month: '', payment_status: '', page: 1 })}
              >
                Reset
              </Button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          {loading && rows.length === 0 ? (
            <div className="flex items-center justify-center py-16 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
              Loading bills...
            </div>
          ) : rows.length === 0 ? (
            <EmptyState
              icon={ReceiptText}
              title="No bills match your filters"
              description="Generate bills for the current billing month to get started."
              action={
                <Button size="sm" onClick={() => setGenOpen(true)}>
                  Generate Monthly Bills
                </Button>
              }
            />
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-line">
                <tr>
                  <th className="px-4 py-3">Subscriber</th>
                  <th className="px-4 py-3">Month</th>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Paid At</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((bill) => (
                  <tr key={bill.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{bill.subscriber_name}</div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {bill.subscriber_phone}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">
                        {formatBillingMonth(bill.billing_month)}
                      </div>
                      <div className="font-mono text-[11px] text-slate-400">
                        {bill.billing_month}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-700">
                      {bill.ampere_plan}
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
                          variant={bill.payment_status === 'paid' ? 'secondary' : 'success'}
                          size="sm"
                          onClick={() => toggleStatus(bill)}
                        >
                          {bill.payment_status === 'paid' ? (
                            <>
                              <XCircle className="h-3.5 w-3.5" />
                              Unpaid
                            </>
                          ) : (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              Mark Paid
                            </>
                          )}
                        </Button>
                        <button
                          type="button"
                          onClick={() => setReceiptBill(bill)}
                          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          title="Print Receipt"
                        >
                          <Printer className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(bill)}
                          className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                          title="Delete Bill"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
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

      {/* Bulk Generate Modal */}
      <Modal
        open={genOpen}
        onClose={() => setGenOpen(false)}
        title="Bulk Generate Monthly Bills"
        description="Issues unpaid bills for all active subscriptions that have not been billed yet for this month."
        size="sm"
      >
        <form onSubmit={handleBulkGenerate} className="space-y-4">
          <Field label="Billing Month" required>
            <Input
              type="month"
              value={genMonth}
              onChange={(e) => setGenMonth(e.target.value)}
              required
            />
          </Field>
          <p className="rounded-md border border-line bg-slate-50 p-3 text-xs text-slate-600">
            Already-billed subscriptions for <strong>{genMonth}</strong> are safely skipped.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setGenOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={generating}>
              Generate Bills
            </Button>
          </div>
        </form>
      </Modal>

      {/* Single Bill Modal */}
      <Modal
        open={singleOpen}
        onClose={() => setSingleOpen(false)}
        title="Issue Single Bill"
        description="Create a bill for one active subscription (defaults to its monthly fee)."
        size="sm"
      >
        <form onSubmit={handleCreateSingle} className="space-y-4">
          <Field label="Active Subscription" required>
            <Select
              value={singleForm.subscription_id}
              onChange={(e) => {
                const sub = activeSubs.find((s) => String(s.id) === e.target.value);
                setSingleForm((f) => ({
                  ...f,
                  subscription_id: e.target.value,
                  amount_due: sub ? sub.monthly_fee : '',
                }));
              }}
              required
            >
              <option value="">Select subscription...</option>
              {activeSubs.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.subscriber_name} — {s.ampere_plan} ({formatCurrency(s.monthly_fee)})
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Billing Month" required>
            <Input
              type="month"
              value={singleForm.billing_month}
              onChange={(e) => setSingleForm((f) => ({ ...f, billing_month: e.target.value }))}
              required
            />
          </Field>
          <Field label="Amount Due ($)" hint="Optional override of subscription monthly fee.">
            <Input
              type="number"
              step="0.01"
              min="0"
              value={singleForm.amount_due}
              onChange={(e) => setSingleForm((f) => ({ ...f, amount_due: e.target.value }))}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setSingleOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={creatingSingle}>
              Issue Bill
            </Button>
          </div>
        </form>
      </Modal>

      <ReceiptModal bill={receiptBill} onClose={() => setReceiptBill(null)} />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Bill"
        message={`Delete the ${deleteTarget?.billing_month} bill (${formatCurrency(deleteTarget?.amount_due)}) for ${deleteTarget?.subscriber_name}?`}
        confirmLabel="Delete Bill"
        loading={deleting}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
