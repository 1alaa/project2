import { useCallback, useEffect, useState } from 'react';
import { Plus, SlidersHorizontal, Trash2, Loader2 } from 'lucide-react';
import { tariffsApi } from '../../api/index.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { formatBillingMonth, getCurrentBillingMonth } from '../../utils/format.js';
import { PageHeader } from '../../components/layout/AppShell.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Field, Input } from '../../components/ui/FormControls.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { ConfirmDialog, EmptyState } from '../../components/ui/Feedback.jsx';

export function TariffsPage() {
  const toast = useToast();
  const { t } = useLanguage();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [form, setForm] = useState({
    billing_month: getCurrentBillingMonth(),
    kwh_rate: '0.42',
    mountain_surcharge_pct: '10',
    exchange_rate: '89800',
    notes: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await tariffsApi.list({ page: 1, limit: 50 });
      setRows(res.data);
    } catch (err) {
      toast.error(t(err.message));
    } finally {
      setLoading(false);
    }
  }, [t, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const openNew = () => {
    setForm({
      billing_month: getCurrentBillingMonth(),
      kwh_rate: '0.42',
      mountain_surcharge_pct: '10',
      exchange_rate: '89800',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (tariff) => {
    setForm({
      billing_month: tariff.billing_month,
      kwh_rate: String(tariff.kwh_rate),
      mountain_surcharge_pct: String(tariff.mountain_surcharge_pct ?? 10),
      exchange_rate: tariff.exchange_rate ? String(tariff.exchange_rate) : '',
      notes: tariff.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await tariffsApi.upsert(form.billing_month, {
        kwh_rate: Number(form.kwh_rate),
        mountain_surcharge_pct: Number(form.mountain_surcharge_pct || 0),
        exchange_rate: form.exchange_rate ? Number(form.exchange_rate) : null,
        notes: form.notes.trim() || null,
      });
      toast.success(`${t('Tariff for')} ${form.billing_month} ${t('saved.')}`);
      setModalOpen(false);
      await load();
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
      await tariffsApi.remove(deleteTarget.id);
      toast.success(`${t('Tariff for')} ${deleteTarget.billing_month} ${t('removed.')}`);
      setDeleteTarget(null);
      await load();
    } catch (err) {
      toast.error(t(err.message));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title={t('Monthly kWh Tariffs')}
        description={t('Set the official monthly price per kWh, mountain zone surcharge (+10%), and reference exchange rate.')}
        actions={
          <Button onClick={openNew}>
            <Plus className="h-4 w-4" />
            {t('Set Monthly Tariff')}
          </Button>
        }
      />

      <div className="rounded-lg border border-line bg-surface shadow-xs overflow-hidden">
        {loading && rows.length === 0 ? (
          <div className="flex items-center justify-center py-16 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin mr-2" />
            {t('Loading monthly tariffs...')}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={SlidersHorizontal}
            title={t('No monthly tariffs configured')}
            description={t('Add a tariff for the current month before entering meter readings.')}
            action={
              <Button size="sm" onClick={openNew}>
                {t('Set Monthly Tariff')}
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-line">
                <tr>
                  <th className="px-4 py-3">{t('Billing Month')}</th>
                  <th className="px-4 py-3 text-right">{t('kWh Rate')}</th>
                  <th className="px-4 py-3 text-right">{t('Mountain Surcharge')}</th>
                  <th className="px-4 py-3 text-right">{t('Exchange Rate (Ref)')}</th>
                  <th className="px-4 py-3">{t('Notes')}</th>
                  <th className="px-4 py-3 text-right">{t('Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((tariff) => (
                  <tr key={tariff.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">
                        {formatBillingMonth(tariff.billing_month)}
                      </div>
                      <div className="font-mono text-[11px] text-slate-400">
                        {tariff.billing_month}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-bold text-slate-900 tabular">
                      ${Number(tariff.kwh_rate).toFixed(4)} / kWh
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-700 tabular">
                      +{Number(tariff.mountain_surcharge_pct).toFixed(1)}%
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 tabular">
                      {tariff.exchange_rate ? `${Number(tariff.exchange_rate).toLocaleString()} LBP` : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 max-w-xs truncate">
                      {tariff.notes || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button variant="secondary" size="sm" onClick={() => openEdit(tariff)}>
                          {t('Edit')}
                        </Button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(tariff)}
                          className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                          title={t('Delete Tariff')}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={t('Set Monthly kWh Tariff')}
        description={t('Existing issued bills retain their historical tariff snapshot.')}
        size="sm"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <Field label={t('Billing Month')} required>
            <Input
              type="month"
              value={form.billing_month}
              onChange={(e) => setForm((f) => ({ ...f, billing_month: e.target.value }))}
              required
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('Rate per kWh ($)')} required>
              <Input
                type="number"
                step="0.0001"
                min="0"
                value={form.kwh_rate}
                onChange={(e) => setForm((f) => ({ ...f, kwh_rate: e.target.value }))}
                required
              />
            </Field>
            <Field label={t('Mountain Surcharge (%)')} hint={t('Above 700m (default 10%).')}>
              <Input
                type="number"
                step="0.1"
                min="0"
                max="100"
                value={form.mountain_surcharge_pct}
                onChange={(e) =>
                  setForm((f) => ({ ...f, mountain_surcharge_pct: e.target.value }))
                }
              />
            </Field>
          </div>
          <Field label={t('Reference Exchange Rate (Optional)')} hint={t('e.g. 89800 LBP/USD')}>
            <Input
              type="number"
              step="1"
              min="1"
              value={form.exchange_rate}
              onChange={(e) => setForm((f) => ({ ...f, exchange_rate: e.target.value }))}
            />
          </Field>
          <Field label={t('Notes (Optional)')}>
            <Input
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="e.g. Ministry of Energy decree"
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              {t('Cancel')}
            </Button>
            <Button type="submit" loading={saving}>
              {t('Save Tariff')}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t('Delete Monthly Tariff')}
        message={t('Remove the tariff configuration? Already-issued bills will keep their saved rates.')}
        confirmLabel={t('Delete')}
        loading={deleting}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
