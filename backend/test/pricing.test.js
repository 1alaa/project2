import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateMeterBillAmount,
  resolveFixedAmpFee,
} from '../src/utils/pricing.js';
import { updatePricingSettingsSchema } from '../src/validators/pricingSettings.validator.js';

test('metered bills default to no fixed ampere fee', () => {
  assert.deepEqual(
    resolveFixedAmpFee(
      { enable_fixed_amp_fee: false, fixed_fee_by_amp: { '10A': 685000 } },
      '10A'
    ),
    { enabled: false, configured: true, amount: 0 }
  );
});

test('enabled fixed ampere fee uses the configured tier amount', () => {
  assert.deepEqual(
    resolveFixedAmpFee(
      { enable_fixed_amp_fee: true, fixed_fee_by_amp: { '15A': 985000 } },
      '15A'
    ),
    { enabled: true, configured: true, amount: 985000 }
  );
});

test('enabled fixed ampere fee accepts numeric tier keys', () => {
  assert.deepEqual(
    resolveFixedAmpFee(
      { enable_fixed_amp_fee: true, fixed_fee_by_amp: { '20': 1285000 } },
      '20A'
    ),
    { enabled: true, configured: true, amount: 1285000 }
  );
});

test('enabled fixed ampere fee reports missing or invalid tier amounts', () => {
  const settings = { enable_fixed_amp_fee: true, fixed_fee_by_amp: { '10A': -1 } };
  assert.deepEqual(resolveFixedAmpFee(settings, '15A'), {
    enabled: true,
    configured: false,
    amount: 0,
  });
  assert.deepEqual(resolveFixedAmpFee(settings, '10A'), {
    enabled: true,
    configured: false,
    amount: 0,
  });
});

test('meter bill totals round consumption before adding fee and arrears', () => {
  assert.deepEqual(
    calculateMeterBillAmount({
      consumptionKwh: 17.5,
      pricePerKwh: 0.42,
      fixedFee: 0,
      arrears: 2,
    }),
    { consumptionCost: 7.35, totalAmount: 9.35 }
  );
});

test('pricing settings accept numeric ampere keys and LBP-scale fee amounts', () => {
  const parsed = updatePricingSettingsSchema.body.parse({
    price_per_kwh: 50382,
    fixed_fee_by_amp: { 5: 385000, 10: 685000, 15: 985000, 20: 1285000 },
    enable_fixed_amp_fee: true,
    currency_label: 'ل.ل',
  });

  assert.equal(parsed.fixed_fee_by_amp['20'], 1285000);
  assert.equal(parsed.enable_fixed_amp_fee, true);
});
