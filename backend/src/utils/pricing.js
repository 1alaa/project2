export function resolveFixedAmpFee(settings, amperePlan) {
  if (!settings?.enable_fixed_amp_fee) {
    return { enabled: false, configured: true, amount: 0 };
  }

  const fees = settings.fixed_fee_by_amp || {};
  const numericTier = String(amperePlan).replace(/A$/, '');
  const tierKey = Object.prototype.hasOwnProperty.call(fees, amperePlan)
    ? amperePlan
    : Object.prototype.hasOwnProperty.call(fees, numericTier)
      ? numericTier
      : null;
  if (tierKey === null) {
    return { enabled: true, configured: false, amount: 0 };
  }

  const amount = Number(fees[tierKey]);
  return Number.isFinite(amount) && amount >= 0
    ? { enabled: true, configured: true, amount }
    : { enabled: true, configured: false, amount: 0 };
}

export function calculateMeterBillAmount({ consumptionKwh, pricePerKwh, fixedFee, arrears }) {
  const consumptionCost =
    Math.round((Number(consumptionKwh) * Number(pricePerKwh) + Number.EPSILON) * 100) / 100;
  const totalAmount =
    Math.round(
      (consumptionCost + Number(fixedFee) + Number(arrears) + Number.EPSILON) * 100
    ) / 100;

  return { consumptionCost, totalAmount };
}
