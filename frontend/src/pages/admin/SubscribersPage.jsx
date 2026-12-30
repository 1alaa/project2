import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Pencil, Trash2, Eye, Users, Loader2 } from 'lucide-react';
import { subscribersApi } from '../../api/index.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { AMPERE_PLANS } from '../../utils/constants.js';
import { formatCurrency, getConfiguredAmpereFee, getTodayISO } from '../../utils/format.js';
import { PageHeader } from '../../components/layout/AppShell.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Field, Input, Select } from '../../components/ui/FormControls.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { ConfirmDialog, EmptyState, PaginationBar } from '../../components/ui/Feedback.jsx';

const emptyForm = () => ({
  full_name: '',
  phone_number: '',
  email: '',
  password: '',
  assign_plan: true,
  ampere_plan: '10A',
  monthly_fee: getConfiguredAmpereFee('10A', 65),
  start_date: getTodayISO(),
  status: 'active',
});

export function SubscribersPage() {
  const toast = useToast();
  const { t } = useLanguage();
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total_pages: 1, total: 0 });
  const [filters, setFilters] = useState({ search: '', status: '', ampere_plan: '', page: 1 });
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadSubscribers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await subscribersApi.list({
        page: filters.page,
        limit: 12,
        search: filters.search || undefined,
        status: filters.status || undefined,
        ampere_plan: filters.ampere_plan || undefined,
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
    const timer = setTimeout(loadSubscribers, 200);
    return () => clearTimeout(timer);
  }, [loadSubscribers]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm());
    setModalOpen(true);
  };

  const openEdit = (sub) => {
    setEditing(sub);
    setForm({
      full_name: sub.full_name,
      phone_number: sub.phone_number,
      email: sub.email || '',
      password: '',
      assign_plan: false,
      ampere_plan: sub.ampere_plan || '10A',
      monthly_fee: sub.monthly_fee ?? 65,
      start_date: getTodayISO(),
      status: 'active',
    });
    setModalOpen(true);
  };

  const handlePlanChange = (planLabel) => {
    const preset = AMPERE_PLANS.find((p) => p.label === planLabel);
    setForm((prev) => ({
      ...prev,
      ampere_plan: planLabel,
      monthly_fee: preset ? getConfiguredAmpereFee(planLabel, preset.defaultFee) : prev.monthly_fee,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        const payload = {
          full_name: form.full_name.trim(),
          phone_number: form.phone_number.trim(),
          email: form.email.trim() || null,
        };
        if (form.password) payload.password = form.password;
        await subscribersApi.update(editing.id, payload);
        toast.success(t('Subscriber updated successfully.'));
      } else {
        const payload = {
          full_name: form.full_name.trim(),
          phone_number: form.phone_number.trim(),
          email: form.email.trim() || null,
          password: form.password,
        };
        if (form.assign_plan) {
          payload.subscription = {
            ampere_plan: form.ampere_plan,
            monthly_fee: Number(form.monthly_fee),
            start_date: form.start_date,
            status: form.status,
          };
        }
        await subscribersApi.create(payload);
        toast.success(t('Subscriber created successfully.'));
      }
      setModalOpen(false);
      await loadSubscribers();
    } catch (err) {
      toast.error(t(err.message));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await subscribersApi.remove(deleteTarget.id);
      toast.success(`${t('Removed subscriber')} ${deleteTarget.full_name}.`);
      setDeleteTarget(null);
      await loadSubscribers();
    } catch (err) {
      toast.error(t(err.message));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title={t('Subscribers')}
        description={t('Manage customer accounts, contact details, and assigned generator plans.')}
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            {t('Add Subscriber')}
          </Button>
        }
      />

      <div className="rounded-lg border border-line bg-surface shadow-xs overflow-hidden">
        {/* Toolbar */}
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder={t('Search by name, phone, or email...')}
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
              <option value="">{t('All Statuses')}</option>
              <option value="active">{t('Active')}</option>
              <option value="suspended">{t('Suspended')}</option>
              <option value="none">{t('No Plan')}</option>
            </Select>
            <Select
              value={filters.ampere_plan}
              onChange={(e) => setFilters((f) => ({ ...f, ampere_plan: e.target.value, page: 1 }))}
              className="w-32"
            >
              <option value="">{t('All Plans')}</option>
              {AMPERE_PLANS.map((p) => (
                <option key={p.label} value={p.label}>
                  {p.label}
                </option>
              ))}
            </Select>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          {loading && rows.length === 0 ? (
            <div className="flex items-center justify-center py-16 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
              {t('Loading subscribers...')}
            </div>
          ) : rows.length === 0 ? (
            <EmptyState
              icon={Users}
              title={t('No subscribers found')}
              description={t('Try adjusting your filters or register a new subscriber.')}
              action={
                <Button onClick={openCreate} size="sm">
                  <Plus className="h-3.5 w-3.5" />
                  {t('Add Subscriber')}
                </Button>
              }
            />
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-line">
                <tr>
                  <th className="px-4 py-3">{t('Subscriber')}</th>
                  <th className="px-4 py-3">{t('Phone')}</th>
                  <th className="px-4 py-3">{t('Plan')}</th>
                  <th className="px-4 py-3">{t('Status')}</th>
                  <th className="px-4 py-3 text-right">{t('Unpaid Balance')}</th>
                  <th className="px-4 py-3 text-right">{t('Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((sub) => (
                  <tr key={sub.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3">
                      <Link
                        to={`/admin/subscribers/${sub.id}`}
                        className="font-semibold text-slate-900 hover:underline"
                      >
                        {sub.full_name}
                      </Link>
                      {sub.email && (
                        <div className="text-xs text-slate-500">{sub.email}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">
                      {sub.phone_number}
                    </td>
                    <td className="px-4 py-3">
                      {sub.ampere_plan ? (
                        <div>
                          <span className="font-mono text-xs font-semibold text-slate-900">
                            {sub.ampere_plan}
                          </span>
                          <div className="text-[11px] text-slate-500 tabular">
                            {formatCurrency(sub.monthly_fee)}/mo
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge status={sub.subscription_status || 'none'} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span
                        className={`font-mono text-xs font-semibold tabular ${
                          Number(sub.unpaid_balance) > 0 ? 'text-amber-700' : 'text-slate-600'
                        }`}
                      >
                        {formatCurrency(sub.unpaid_balance)}
                      </span>
                      {sub.unpaid_bills_count > 0 && (
                        <div className="text-[11px] text-slate-400">
                          {sub.unpaid_bills_count} unpaid
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          to={`/admin/subscribers/${sub.id}`}
                          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          title={t('View Details')}
                        >
                          <Eye className="h-4 w-4" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => openEdit(sub)}
                          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          title={t('Edit Subscriber')}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(sub)}
                          className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                          title={t('Delete Subscriber')}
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

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={t(editing ? 'Edit Subscriber' : 'Add New Subscriber')}
        description={
          editing
            ? t('Update subscriber contact details or reset their password.')
            : t('Create a customer account and optionally assign their initial ampere plan.')
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label={t('Full Name')} required>
              <Input
                value={form.full_name}
                onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))}
                placeholder="Karim Haddad"
                required
              />
            </Field>
            <Field label={t('Phone Number')} required>
              <Input
                value={form.phone_number}
                onChange={(e) => setForm((f) => ({ ...f, phone_number: e.target.value }))}
                placeholder="+96170123456"
                required
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label={t('Email (Optional)')}>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="customer@example.com"
              />
            </Field>
            <Field
              label={t(editing ? 'New Password (Optional)' : 'Password')}
              required={!editing}
            >
              <Input
                type="password"
                value={form.password}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                placeholder={editing ? 'Leave blank to keep' : 'Min 8 characters'}
                minLength={editing && !form.password ? undefined : 8}
                required={!editing}
              />
            </Field>
          </div>

          {!editing && (
            <div className="rounded-md border border-line bg-slate-50 p-4 space-y-3">
              <label className="flex items-center gap-2 text-sm font-medium text-slate-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.assign_plan}
                  onChange={(e) => setForm((f) => ({ ...f, assign_plan: e.target.checked }))}
                  className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                />
                {t('Assign an ampere subscription immediately')}
              </label>

              {form.assign_plan && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 pt-1">
                  <Field label={t('Ampere Plan')} required>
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
                  <Field label={t('Monthly Fee ($)')} required>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      value={form.monthly_fee}
                      onChange={(e) => setForm((f) => ({ ...f, monthly_fee: e.target.value }))}
                      required
                    />
                  </Field>
                  <Field label={t('Start Date')} required>
                    <Input
                      type="date"
                      value={form.start_date}
                      onChange={(e) => setForm((f) => ({ ...f, start_date: e.target.value }))}
                      required
                    />
                  </Field>
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              {t('Cancel')}
            </Button>
            <Button type="submit" loading={saving}>
              {t(editing ? 'Save Changes' : 'Create Subscriber')}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t('Delete Subscriber')}
        message={t('This will permanently delete this subscriber along with all of their subscriptions and billing records. This action cannot be undone.')}
        confirmLabel={t('Delete Subscriber')}
        loading={deleting}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
