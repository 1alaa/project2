import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Pencil, Gauge, Loader2 } from 'lucide-react';
import { subscribersApi, subscriptionsApi } from '../../api/index.js';
import { useToast } from '../../context/ToastContext.jsx';
import { AMPERE_PLANS } from '../../utils/constants.js';
import { formatCurrency, formatDate, getTodayISO } from '../../utils/format.js';
import { PageHeader } from '../../components/layout/AppShell.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Field, Input, Select } from '../../components/ui/FormControls.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { EmptyState, PaginationBar } from '../../components/ui/Feedback.jsx';

export function SubscriptionsPage() {
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total_pages: 1, total: 0 });
  const [filters, setFilters] = useState({ search: '', status: '', ampere_plan: '', page: 1 });
  const [loading, setLoading] = useState(true);

  const [subscribers, setSubscribers] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    subscriber_id: '',
    ampere_plan: '10A',
    monthly_fee: 65,
    start_date: getTodayISO(),
    status: 'active',
  });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await subscriptionsApi.list({
        page: filters.page,
        limit: 12,
        search: filters.search || undefined,
        status: filters.status || undefined,
        ampere_plan: filters.ampere_plan || undefined,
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
    const timer = setTimeout(load, 200);
    return () => clearTimeout(timer);
  }, [load]);

  const openCreate = async () => {
    setEditing(null);
    setForm({
      subscriber_id: '',
      ampere_plan: '10A',
      monthly_fee: 65,
      start_date: getTodayISO(),
      status: 'active',
    });
    setModalOpen(true);
    try {
      const res = await subscribersApi.list({ limit: 100 });
      setSubscribers(res.data);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const openEdit = (sub) => {
    setEditing(sub);
    setForm({
      subscriber_id: sub.subscriber_id,
      ampere_plan: sub.ampere_plan,
      monthly_fee: sub.monthly_fee,
      start_date: String(sub.start_date || '').slice(0, 10),
      status: sub.status,
    });
    setModalOpen(true);
  };

  const handlePlanChange = (planLabel) => {
    const preset = AMPERE_PLANS.find((p) => p.label === planLabel);
    setForm((f) => ({
      ...f,
      ampere_plan: planLabel,
      monthly_fee: preset ? preset.defaultFee : f.monthly_fee,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await subscriptionsApi.update(editing.id, {
          ampere_plan: form.ampere_plan,
          monthly_fee: Number(form.monthly_fee),
          start_date: form.start_date,
          status: form.status,
        });
        toast.success('Subscription plan updated.');
      } else {
        await subscriptionsApi.create({
          subscriber_id: Number(form.subscriber_id),
          ampere_plan: form.ampere_plan,
          monthly_fee: Number(form.monthly_fee),
          start_date: form.start_date,
          status: form.status,
        });
        toast.success('Subscription assigned.');
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (sub) => {
    const nextStatus = sub.status === 'active' ? 'suspended' : 'active';
    try {
      await subscriptionsApi.update(sub.id, { status: nextStatus });
      toast.success(`${sub.subscriber_name}'s plan set to ${nextStatus}.`);
      await load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div>
      <PageHeader
        title="Ampere Plans & Subscriptions"
        description="Assign generator ampere capacities, adjust monthly fees, and control active/suspended lines."
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Assign Plan
          </Button>
        }
      />

      <div className="rounded-lg border border-line bg-surface shadow-xs overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Search by subscriber name or phone..."
              value={filters.search}
              onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value, page: 1 }))}
              className="pl-9"
            />
          </div>
          <div className="flex items-center gap-2">
            <Select
              value={filters.status}
              onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value, page: 1 }))}
              className="w-36"
            >
              <option value="">All Statuses</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
            </Select>
            <Select
              value={filters.ampere_plan}
              onChange={(e) => setFilters((f) => ({ ...f, ampere_plan: e.target.value, page: 1 }))}
              className="w-32"
            >
              <option value="">All Plans</option>
              {AMPERE_PLANS.map((p) => (
                <option key={p.label} value={p.label}>
                  {p.label}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="overflow-x-auto">
          {loading && rows.length === 0 ? (
            <div className="flex items-center justify-center py-16 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
              Loading subscriptions...
            </div>
          ) : rows.length === 0 ? (
            <EmptyState
              icon={Gauge}
              title="No subscriptions found"
              description="Assign an ampere plan to a subscriber to start monthly billing."
            />
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-line">
                <tr>
                  <th className="px-4 py-3">Subscriber</th>
                  <th className="px-4 py-3">Ampere Plan</th>
                  <th className="px-4 py-3 text-right">Monthly Fee</th>
                  <th className="px-4 py-3">Start Date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((sub) => (
                  <tr key={sub.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <Link
                        to={`/admin/subscribers/${sub.subscriber_id}`}
                        className="font-semibold text-slate-900 hover:underline"
                      >
                        {sub.subscriber_name}
                      </Link>
                      <div className="font-mono text-[11px] text-slate-500">
                        {sub.subscriber_phone}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded border border-line bg-slate-50 px-2 py-0.5 font-mono text-xs font-bold text-slate-900">
                        {sub.ampere_plan}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-slate-900 tabular">
                      {formatCurrency(sub.monthly_fee)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {formatDate(sub.start_date)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge status={sub.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button variant="secondary" size="sm" onClick={() => toggleStatus(sub)}>
                          {sub.status === 'active' ? 'Suspend' : 'Activate'}
                        </Button>
                        <button
                          type="button"
                          onClick={() => openEdit(sub)}
                          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          title="Edit Subscription"
                        >
                          <Pencil className="h-4 w-4" />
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Plan — ${editing.subscriber_name}` : 'Assign Ampere Plan'}
        size="sm"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {!editing && (
            <Field label="Subscriber" required>
              <Select
                value={form.subscriber_id}
                onChange={(e) => setForm((f) => ({ ...f, subscriber_id: e.target.value }))}
                required
              >
                <option value="">Select a subscriber...</option>
                {subscribers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.full_name} ({s.phone_number})
                  </option>
                ))}
              </Select>
            </Field>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Field label="Ampere Plan" required>
              <Select
                value={form.ampere_plan}
                onChange={(e) => handlePlanChange(e.target.value)}
              >
                {AMPERE_PLANS.map((p) => (
                  <option key={p.label} value={p.label}>
                    {p.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Monthly Fee ($)" required>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={form.monthly_fee}
                onChange={(e) => setForm((f) => ({ ...f, monthly_fee: e.target.value }))}
                required
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Start Date" required>
              <Input
                type="date"
                value={form.start_date}
                onChange={(e) => setForm((f) => ({ ...f, start_date: e.target.value }))}
                required
              />
            </Field>
            <Field label="Status" required>
              <Select
                value={form.status}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
              >
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
              </Select>
            </Field>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Save Changes' : 'Assign Plan'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
