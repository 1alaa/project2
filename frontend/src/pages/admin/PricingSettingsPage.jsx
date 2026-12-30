import { useEffect, useState } from 'react';
import { Loader2, RotateCcw, Save } from 'lucide-react';
import { adminApi, pricingSettingsApi } from '../../api/index.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { AMPERE_PLANS, CURRENCY_SYMBOL } from '../../utils/constants.js';
import { clearAppStorageForDemoReset } from '../../utils/appDataVersion.js';
import { PageHeader } from '../../components/layout/AppShell.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { ConfirmDialog } from '../../components/ui/Feedback.jsx';
import { Field, Input } from '../../components/ui/FormControls.jsx';

const DEFAULT_FEES = Object.fromEntries(AMPERE_PLANS.map(({ label, defaultFee }) => [label, defaultFee]));

function normalizeFees(settingsFees = {}) {
  return Object.fromEntries(
    AMPERE_PLANS.map(({ label, defaultFee }) => [
      label,
      settingsFees[label] ?? settingsFees[label.replace(/A$/, '')] ?? defaultFee,
    ])
  );
}

export function PricingSettingsPage() {
  const { t } = useLanguage();
  const toast = useToast();
  const [form, setForm] = useState({
    price_per_kwh: '0.42',
    fixed_fee_by_amp: DEFAULT_FEES,
    enable_fixed_amp_fee: false,
    currency_label: CURRENCY_SYMBOL,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  useEffect(() => {
    let active = true;
    pricingSettingsApi.get()
      .then(({ settings }) => {
        if (!active || !settings) return;
        setForm({
          price_per_kwh: String(settings.price_per_kwh),
          fixed_fee_by_amp: normalizeFees(settings.fixed_fee_by_amp),
          enable_fixed_amp_fee: Boolean(settings.enable_fixed_amp_fee),
          currency_label: settings.currency_label,
        });
      })
      .catch((err) => toast.error(t(err.message)))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [toast]);

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = {
        price_per_kwh: Number(form.price_per_kwh),
        fixed_fee_by_amp: Object.fromEntries(
          Object.entries(form.fixed_fee_by_amp).map(([plan, fee]) => [plan, Number(fee)])
        ),
        enable_fixed_amp_fee: form.enable_fixed_amp_fee,
        currency_label: form.currency_label.trim(),
      };
      const { settings } = await pricingSettingsApi.update(payload);
      setForm({
        price_per_kwh: String(settings.price_per_kwh),
        fixed_fee_by_amp: normalizeFees(settings.fixed_fee_by_amp),
        enable_fixed_amp_fee: Boolean(settings.enable_fixed_amp_fee),
        currency_label: settings.currency_label,
      });
      try {
        localStorage.setItem('gridpay_currency_label', settings.currency_label);
        localStorage.setItem('gridpay_fixed_fee_by_amp', JSON.stringify(settings.fixed_fee_by_amp));
        localStorage.setItem('gridpay_enable_fixed_amp_fee', String(settings.enable_fixed_amp_fee));
      } catch {
        // The saved server settings remain authoritative when storage is unavailable.
      }
      toast.success(t('Pricing settings saved.'));
    } catch (err) {
      toast.error(t(err.message));
    } finally {
      setSaving(false);
    }
  };

  const handleResetDemoData = async () => {
    setResetting(true);
    let serverResetCompleted = false;
    try {
      await adminApi.resetDemoData();
      serverResetCompleted = true;
      clearAppStorageForDemoReset();
      window.location.reload();
    } catch (err) {
      if (serverResetCompleted) {
        console.error('[demo reset] Server reset succeeded, but browser storage could not be cleared:', err);
        toast.error(t('Demo data was reset, but local app storage could not be cleared. Sign out and reload before continuing.'));
      } else {
        toast.error(t(err.message));
      }
      setConfirmResetOpen(false);
      setResetting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-sm text-slate-500">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        {t('Loading workspace...')}
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={t('Pricing Settings')}
        description={t('Set the default kWh rate, optional fixed ampere fee, and currency label.')}
      />
      <form
        onSubmit={handleSave}
        className="max-w-2xl space-y-5 rounded-lg border border-line bg-surface p-5 shadow-xs"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={`${t('Price per kWh')} (kWh)`} hint={t('Default rate used when a monthly tariff is not configured.')}>
            <Input
              type="number"
              min="0"
              step="0.0001"
              value={form.price_per_kwh}
              onChange={(event) => setForm((current) => ({ ...current, price_per_kwh: event.target.value }))}
              required
            />
          </Field>
          <Field label={t('Currency label')}>
            <Input
              value={form.currency_label}
              onChange={(event) => setForm((current) => ({ ...current, currency_label: event.target.value }))}
              maxLength={12}
              required
            />
          </Field>
        </div>
        <section className="space-y-3 rounded-md border border-line bg-slate-50 p-4">
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={form.enable_fixed_amp_fee}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  enable_fixed_amp_fee: event.target.checked,
                }))
              }
              className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-slate-900"
            />
            <span>
              <span className="block text-sm font-semibold text-slate-900">
                {t('Enable Fixed Ampere Fee')}
              </span>
              <span className="mt-1 block text-xs text-slate-500">
                {t('When enabled, the configured fee for each ampere plan is included in metered bills.')}
              </span>
            </span>
          </label>
          {form.enable_fixed_amp_fee ? (
            <div className="space-y-3 border-t border-line pt-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">{t('Fixed fee by amperage')}</h2>
                <p className="mt-1 text-xs text-slate-500">
                  {t('Set the fixed fee included in metered bills for each ampere plan.')}
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {AMPERE_PLANS.map(({ label }) => (
                  <Field key={label} label={`${label} — ${t('Fixed Monthly Fee')}`}>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.fixed_fee_by_amp[label] ?? ''}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          fixed_fee_by_amp: {
                            ...current.fixed_fee_by_amp,
                            [label]: event.target.value,
                          },
                        }))
                      }
                      required
                    />
                  </Field>
                ))}
              </div>
            </div>
          ) : (
            <p className="border-t border-line pt-3 text-xs text-slate-500">
              {t('Metered bills will not include a fixed ampere fee while this option is off.')}
            </p>
          )}
        </section>
        <div className="flex justify-end">
          <Button type="submit" loading={saving}>
            <Save className="h-4 w-4" />
            {t('Save Pricing Settings')}
          </Button>
        </div>
      </form>
      <section className="mt-6 max-w-2xl rounded-lg border border-red-200 bg-white p-5 shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">{t('Reset Demo Data')}</h2>
            <p className="mt-1 max-w-xl text-xs leading-relaxed text-slate-500">
              {t('Replace only demo subscribers and their meter bills. Admin and non-demo accounts are preserved. This signs you out and turns the fixed ampere fee off.')}
            </p>
          </div>
          <Button variant="danger" onClick={() => setConfirmResetOpen(true)}>
            <RotateCcw className="h-4 w-4" />
            {t('Reset Demo Data')}
          </Button>
        </div>
      </section>
      <ConfirmDialog
        open={confirmResetOpen}
        title={t('Reset Demo Data?')}
        message={t('This replaces only tagged demo subscribers and their bills. Your administrator and non-demo accounts remain unchanged. The fixed ampere fee will be turned off, and you will be signed out. Continue?')}
        confirmLabel={t('Reset Demo Data')}
        loading={resetting}
        onConfirm={handleResetDemoData}
        onClose={() => setConfirmResetOpen(false)}
      />
    </div>
  );
}
