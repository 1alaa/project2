import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Send,
  SlidersHorizontal,
} from 'lucide-react';
import { billsApi } from '../../api/index.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { formatBillingMonth, formatCurrency, formatDate, getCurrentBillingMonth } from '../../utils/format.js';
import { PageHeader } from '../../components/layout/AppShell.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Field, Input, Select } from '../../components/ui/FormControls.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { EmptyState } from '../../components/ui/Feedback.jsx';

function computePreview(row, draft) {
  if (!draft) return null;
  const prev = Number(row.last_meter_reading || 0);
  const curr = draft.current_reading === '' ? null : Number(draft.current_reading);
  const rate = row.effective_kwh_rate !== null ? Number(row.effective_kwh_rate) : null;
  const fixedFeeEnabled = Boolean(row.fixed_fee_enabled);
  const baseFee = fixedFeeEnabled ? Number(row.base_fee || 0) : 0;

  if (curr === null || Number.isNaN(curr) || rate === null) return null;

  let kwh = 0;
  let error =
    fixedFeeEnabled && !row.fixed_fee_configured
      ? 'A fixed fee must be configured for this ampere plan before issuing bills.'
      : null;

  if (draft.reading_type === 'replacement') {
    const oldFinal = draft.old_meter_final === '' ? null : Number(draft.old_meter_final);
    const newStart = draft.new_meter_start === '' ? 0 : Number(draft.new_meter_start);
    if (oldFinal === null || Number.isNaN(oldFinal)) {
      error = 'Enter old final';
    } else if (oldFinal < prev) {
      error = 'Old final < prev';
    } else if (curr < newStart) {
      error = 'New curr < start';
    } else {
      kwh = oldFinal - prev + (curr - newStart);
    }
  } else if (draft.reading_type === 'rollover') {
    const maxVal = Number(row.meter_max_value || 99999);
    kwh = curr >= prev ? curr - prev : maxVal - prev + curr;
  } else {
    if (curr < prev) {
      error = 'Reading < previous';
    } else {
      kwh = curr - prev;
    }
  }

  const avg = Number(row.avg_kwh_3m || 0);
  const isAnomaly = !error && avg > 0 && kwh > avg * 2.5;
  const total = error ? null : baseFee + kwh * rate + Number(row.previous_balance || 0);

  return { kwh, total, isAnomaly, error };
}

export function MeterReadingsPage() {
  const toast = useToast();
  const { t } = useLanguage();
  const [month, setMonth] = useState(getCurrentBillingMonth());
  const [sheet, setSheet] = useState(null);
  const [loading, setLoading] = useState(true);
  const [drafts, setDrafts] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const [replaceModalRow, setReplaceModalRow] = useState(null);
  const [replaceForm, setReplaceForm] = useState({
    old_meter_final: '',
    new_meter_number: '',
    new_meter_start: '0',
    current_reading: '',
    notes: '',
  });

  const loadSheet = useCallback(async () => {
    setLoading(true);
    try {
      const res = await billsApi.meterSheet(month);
      setSheet(res);
      const nextDrafts = {};
      for (const sub of res.subscriptions) {
        nextDrafts[sub.subscription_id] = {
          reading_type: 'actual',
          current_reading: '',
          old_meter_final: '',
          new_meter_number: '',
          new_meter_start: '0',
          notes: '',
        };
      }
      setDrafts(nextDrafts);
    } catch (err) {
      toast.error(t(err.message));
    } finally {
      setLoading(false);
    }
  }, [month, toast]);

  useEffect(() => {
    loadSheet();
  }, [loadSheet]);

  const updateDraft = (subId, patch) => {
    setDrafts((prev) => ({
      ...prev,
      [subId]: { ...(prev[subId] || {}), ...patch },
    }));
  };

  const applyEstimatedReading = (row) => {
    const avg = Number(row.avg_kwh_3m || 0);
    const estCurr = Number(row.last_meter_reading || 0) + avg;
    updateDraft(row.subscription_id, {
      reading_type: 'estimated',
      current_reading: String(Math.round(estCurr * 100) / 100),
    });
  };

  const openReplacementModal = (row) => {
    const currentDraft = drafts[row.subscription_id] || {};
    setReplaceModalRow(row);
    setReplaceForm({
      old_meter_final: currentDraft.old_meter_final || String(row.last_meter_reading || 0),
      new_meter_number: currentDraft.new_meter_number || '',
      new_meter_start: currentDraft.new_meter_start || '0',
      current_reading: currentDraft.current_reading || '',
      notes: currentDraft.notes || '',
    });
  };

  const saveReplacementDraft = (e) => {
    e.preventDefault();
    if (!replaceModalRow) return;
    updateDraft(replaceModalRow.subscription_id, {
      reading_type: 'replacement',
      old_meter_final: replaceForm.old_meter_final,
      new_meter_number: replaceForm.new_meter_number.trim(),
      new_meter_start: replaceForm.new_meter_start,
      current_reading: replaceForm.current_reading,
      notes: replaceForm.notes,
    });
    setReplaceModalRow(null);
  };

  const readyReadings = useMemo(() => {
    if (!sheet?.subscriptions) return [];
    return sheet.subscriptions
      .filter((row) => !row.existing_bill_id)
      .map((row) => {
        const draft = drafts[row.subscription_id];
        const preview = computePreview(row, draft);
        return { row, draft, preview };
      })
      .filter((item) => item.preview && !item.preview.error);
  }, [sheet, drafts]);

  const handleSubmitAll = async () => {
    if (readyReadings.length === 0) {
      toast.info(t('Enter at least one valid current meter reading first.'));
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        billing_month: month,
        readings: readyReadings.map(({ row, draft }) => ({
          subscription_id: row.subscription_id,
          reading_type: draft.reading_type,
          current_reading: Number(draft.current_reading),
          ...(draft.reading_type === 'replacement'
            ? {
                old_meter_final: Number(draft.old_meter_final),
                new_meter_number: draft.new_meter_number || undefined,
                new_meter_start: Number(draft.new_meter_start),
              }
            : {}),
          notes: draft.notes || undefined,
        })),
      };
      const res = await billsApi.submitMeterReadings(payload);
      toast.success(
        `${t('Issued')} ${res.created_count} ${t('Metered Bills')} (${month})${
          res.skipped_count ? ` (${res.skipped_count} skipped)` : ''
        }.`
      );
      await loadSheet();
    } catch (err) {
      toast.error(t(err.message));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title={t('Meter Readings Entry')}
        description={t('Enter monthly kWh readings for metered subscribers. Supports actual, estimated, rollover, and meter replacement.')}
        actions={
          <>
            <Input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="w-40 font-mono text-xs"
              aria-label={t('Billing Month')}
            />
            <Button variant="secondary" onClick={loadSheet}>
              <RefreshCw className="h-4 w-4" />
              {t('Refresh')}
            </Button>
            <Button
              onClick={handleSubmitAll}
              loading={submitting}
              disabled={readyReadings.length === 0}
            >
              <Send className="h-4 w-4" />
              {t('Issue')} {readyReadings.length > 0 ? `${readyReadings.length} ` : ''}{t('Metered Bills')}
            </Button>
          </>
        }
      />

      {/* Tariff Status Banner */}
      <div className="mb-5 rounded-lg border border-line bg-white px-4 py-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        {sheet?.tariff ? (
          <>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
              <span className="font-semibold text-slate-900">
                {t('Tariff for')} {formatBillingMonth(month)}:
              </span>
              <span className="font-mono font-bold text-slate-900">
                {sheet.pricing_settings?.currency_label || '$'}{Number(sheet.tariff.kwh_rate).toFixed(4)} / kWh
              </span>
              <span>· Mountain zone: +{Number(sheet.tariff.mountain_surcharge_pct)}%</span>
              {sheet.tariff.exchange_rate && (
                <span>· Ref: {Number(sheet.tariff.exchange_rate).toLocaleString()} LBP</span>
              )}
            </div>
            <Link
              to="/admin/tariffs"
              className="text-xs font-semibold text-slate-700 hover:text-slate-900 underline"
            >
              {t('Edit monthly tariff')}
            </Link>
          </>
        ) : sheet?.pricing_settings?.price_per_kwh !== undefined ? (
          <div className="flex w-full items-center justify-between gap-3 text-xs text-slate-600">
            <span>
              {t('Default rate')}: <strong className="font-mono text-slate-900">
                {sheet.pricing_settings.currency_label}{Number(sheet.pricing_settings.price_per_kwh).toFixed(4)} / kWh
              </strong>
            </span>
            <Link to="/admin/tariffs" className="text-xs font-semibold text-slate-700 underline">
              {t('Edit monthly tariff')}
            </Link>
          </div>
        ) : (
          <div className="flex w-full items-center justify-between gap-3 text-xs text-amber-800">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
              <span>
                {t('No monthly kWh tariff is set for')} <strong>{month}</strong>.
              </span>
            </div>
            <Link to="/admin/tariffs">
              <Button size="sm" variant="secondary">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                {t('Set Tariff')}
              </Button>
            </Link>
          </div>
        )}
      </div>

      {/* Readings Table */}
      <div className="rounded-lg border border-line bg-surface shadow-xs overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin mr-2" />
            Loading metered subscriptions...
          </div>
        ) : !sheet?.subscriptions?.length ? (
          <EmptyState
            icon={Activity}
            title="No active metered subscriptions"
            description="Assign a subscriber to a Metered billing plan under Subscribers or Ampere & Meters."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-line">
                <tr>
                  <th className="px-4 py-3">{t('Subscriber / Meter')}</th>
                      <th className="px-4 py-3 text-right">{t('Prev (kWh)')}</th>
                      <th className="px-4 py-3">{t('Reading Type')}</th>
                      <th className="px-4 py-3 w-40">{t('Current (kWh)')}</th>
                      <th className="px-4 py-3 text-right">{t('Usage')}</th>
                      <th className="px-4 py-3 text-right">{t('Rate + Base')}</th>
                      <th className="px-4 py-3 text-right">{t('Est. Total')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {sheet.subscriptions.map((row) => {
                  const alreadyBilled = Boolean(row.existing_bill_id);
                  const draft = drafts[row.subscription_id] || {
                    reading_type: 'actual',
                    current_reading: '',
                  };
                  const preview = alreadyBilled ? null : computePreview(row, draft);

                  return (
                    <tr
                      key={row.subscription_id}
                      className={alreadyBilled ? 'bg-slate-50/60' : 'hover:bg-slate-50/60'}
                    >
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{row.subscriber_name}</div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 font-mono">
                          <span>{row.meter_number || t('No Meter #')}</span>
                          {row.ampere_plan && <span>· {row.ampere_plan}</span>}
                          {row.phase_type === 'three_phase' && <span>· 3-Phase</span>}
                          {row.is_mountain_zone && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.2 text-[10px] font-sans font-semibold text-slate-700">
                              Mountain +10%
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-700 tabular">
                        {alreadyBilled
                          ? Number(row.existing_previous_reading).toLocaleString()
                          : Number(row.last_meter_reading).toLocaleString()}
                        {!alreadyBilled && Number(row.avg_kwh_3m) > 0 && (
                          <div className="text-[10px] text-slate-400">
                            avg {Number(row.avg_kwh_3m).toFixed(0)} kWh
                          </div>
                        )}
                        {!alreadyBilled && row.last_updated_date && (
                          <div className="text-[10px] text-slate-400">
                            {t('Updated')}: {formatDate(row.last_updated_date)}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        {alreadyBilled ? (
                          <Badge status={row.existing_reading_type || 'actual'} />
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <Select
                              value={draft.reading_type}
                              onChange={(e) => {
                                const val = e.target.value;
                                if (val === 'estimated') {
                                  applyEstimatedReading(row);
                                } else if (val === 'replacement') {
                                  openReplacementModal(row);
                                } else {
                                  updateDraft(row.subscription_id, { reading_type: val });
                                }
                              }}
                              className="h-8 text-xs w-32"
                            >
                              <option value="actual">{t('Actual')}</option>
                              <option value="estimated">{t('Estimated')}</option>
                              <option value="rollover">{t('Rollover')}</option>
                              <option value="replacement">{t('Replace Meter')}</option>
                            </Select>
                            {draft.reading_type === 'replacement' && (
                              <button
                                type="button"
                                onClick={() => openReplacementModal(row)}
                                className="text-[11px] font-semibold text-slate-700 underline"
                              >
                                Edit
                              </button>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        {alreadyBilled ? (
                          <span className="font-mono text-xs font-semibold text-slate-900 tabular">
                            {Number(row.existing_current_reading).toLocaleString()}
                          </span>
                        ) : (
                          <Input
                            type="number"
                            step="0.01"
                            min={draft.reading_type === 'rollover' ? 0 : Number(row.last_meter_reading || 0)}
                            placeholder={t('Enter reading')}
                            value={draft.current_reading}
                            disabled={
                              row.effective_kwh_rate === null || draft.reading_type === 'replacement'
                            }
                            onChange={(e) =>
                              updateDraft(row.subscription_id, { current_reading: e.target.value })
                            }
                            className="h-8 font-mono text-xs"
                            aria-invalid={Boolean(preview?.error)}
                          />
                        )}
                        {!alreadyBilled && preview?.error && (
                          <p role="alert" className="mt-1 text-[11px] font-medium text-red-600">
                            {t(preview.error)}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-3 text-right font-mono text-xs tabular">
                        {alreadyBilled ? (
                          <span className="font-semibold text-slate-900">
                            {Number(row.existing_kwh_consumed).toFixed(2)} kWh
                          </span>
                        ) : preview?.error ? (
                          <span className="font-sans text-xs font-medium text-red-600">
                            {t(preview.error)}
                          </span>
                        ) : preview ? (
                          <div className="inline-flex flex-col items-end">
                            <span className="font-semibold text-slate-900">
                              {preview.kwh.toFixed(2)} kWh
                            </span>
                            {preview.isAnomaly && (
                              <span className="mt-0.5 inline-flex items-center gap-1 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-sans font-semibold text-amber-800 border border-amber-200">
                                <AlertTriangle className="h-3 w-3" />
                                {t('High usage')}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      <td className="px-4 py-3 text-right font-mono text-[11px] text-slate-600 tabular">
                        {row.effective_kwh_rate !== null ? (
                          <>
                            <div>{sheet?.pricing_settings?.currency_label || '$'}{Number(row.effective_kwh_rate).toFixed(4)}/kWh</div>
                            {row.fixed_fee_enabled ? (
                              row.fixed_fee_configured ? (
                                <div className="text-slate-400">
                                  + {formatCurrency(row.base_fee)} {t('Fixed fee')}
                                </div>
                              ) : (
                                <div className="font-sans text-red-600">
                                  {t('Fixed fee not configured')}
                                </div>
                              )
                            ) : (
                              <div className="font-sans text-slate-400">
                                {t('Fixed fee disabled')}
                              </div>
                            )}
                            {Number(row.previous_balance) > 0 && (
                              <div className="text-amber-700">
                                + {formatCurrency(row.previous_balance)} {t('Arrears')}
                              </div>
                            )}
                          </>
                        ) : (
                          <span className="text-red-600 font-sans">No tariff</span>
                        )}
                      </td>

                      <td className="px-4 py-3 text-right">
                        {alreadyBilled ? (
                          <div className="inline-flex flex-col items-end gap-0.5">
                            <span className="font-mono text-xs font-bold text-slate-900 tabular">
                              {formatCurrency(row.existing_amount_due)}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                              <CheckCircle2 className="h-3 w-3" />
                              {t('Billed')}
                            </span>
                          </div>
                        ) : preview && preview.total !== null ? (
                          <span className="font-mono text-xs font-bold text-slate-900 tabular">
                            {formatCurrency(preview.total)}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Meter Replacement Modal */}
      <Modal
        open={Boolean(replaceModalRow)}
        onClose={() => setReplaceModalRow(null)}
        title={`${t('Meter Replacement')} — ${replaceModalRow?.subscriber_name || ''}`}
        description={t('Split-period calculation: (Old Final − Previous) + (New Current − New Start).')}
        size="sm"
      >
        <form onSubmit={saveReplacementDraft} className="space-y-4">
          <div className="rounded-md border border-line bg-slate-50 px-3 py-2 text-xs text-slate-600">
            {t('Previous Reading')}:
            <strong className="font-mono text-slate-900">
              {replaceModalRow?.last_meter_reading} kWh
            </strong>
          </div>
          <Field label={t('Old Meter Final Reading')} required>
            <Input
              type="number"
              step="0.01"
              min={replaceModalRow?.last_meter_reading || 0}
              value={replaceForm.old_meter_final}
              onChange={(e) => setReplaceForm((f) => ({ ...f, old_meter_final: e.target.value }))}
              required
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('New Meter Number')} hint={t('Optional update')}>
              <Input
                value={replaceForm.new_meter_number}
                onChange={(e) =>
                  setReplaceForm((f) => ({ ...f, new_meter_number: e.target.value }))
                }
                placeholder="M-1099"
              />
            </Field>
            <Field label={t('New Meter Start')} required>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={replaceForm.new_meter_start}
                onChange={(e) =>
                  setReplaceForm((f) => ({ ...f, new_meter_start: e.target.value }))
                }
                required
              />
            </Field>
          </div>
          <Field label={t('End-of-Month Reading (New Meter)')} required>
            <Input
              type="number"
              step="0.01"
              min={replaceForm.new_meter_start || 0}
              value={replaceForm.current_reading}
              onChange={(e) => setReplaceForm((f) => ({ ...f, current_reading: e.target.value }))}
              required
            />
          </Field>
          <Field label={t('Notes (Optional)')}>
            <Input
              value={replaceForm.notes}
              onChange={(e) => setReplaceForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="Reason for meter swap"
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setReplaceModalRow(null)}>
              {t('Cancel')}
            </Button>
            <Button type="submit">{t('Apply Replacement')}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
