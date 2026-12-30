import assert from 'node:assert/strict';
import test from 'node:test';
import { createSubscriptionSchema } from '../src/validators/subscription.validator.js';

test('metered subscriptions may omit an ampere plan', () => {
  const result = createSubscriptionSchema.body.safeParse({
    subscriber_id: 1,
    monthly_fee: 0,
    billing_type: 'metered',
    meter_number: 'MTR-301-003',
  });

  assert.equal(result.success, true);
  assert.equal(result.data.ampere_plan, undefined);
});

test('fixed subscriptions still require an ampere plan', () => {
  const result = createSubscriptionSchema.body.safeParse({
    subscriber_id: 1,
    monthly_fee: 35,
    billing_type: 'fixed',
  });

  assert.equal(result.success, false);
  assert.ok(result.error.issues.some((issue) => issue.path[0] === 'ampere_plan'));
});
