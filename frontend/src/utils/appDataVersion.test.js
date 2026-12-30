import assert from 'node:assert/strict';
import test from 'node:test';
import {
  APP_DATA_VERSION,
  APP_DATA_VERSION_KEY,
  clearAppStorageForDemoReset,
  initializeAppDataVersion,
} from './appDataVersion.js';

function createStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
    values,
  };
}

test('migrates missing and older versions without clearing unrelated storage', () => {
  for (const version of [null, '1.0']) {
    const storage = createStorage({
      ...(version === null ? {} : { [APP_DATA_VERSION_KEY]: version }),
      gridpay_demo_subscribers: 'old demo records',
      gridpay_enable_fixed_amp_fee: 'true',
      unrelated_app_key: 'keep',
    });

    assert.equal(initializeAppDataVersion(storage), true);
    assert.equal(storage.getItem(APP_DATA_VERSION_KEY), APP_DATA_VERSION);
    assert.equal(storage.getItem('gridpay_demo_subscribers'), null);
    assert.equal(storage.getItem('gridpay_enable_fixed_amp_fee'), null);
    assert.equal(storage.getItem('unrelated_app_key'), 'keep');
  }
});

test('does not downgrade a newer app data version', () => {
  const storage = createStorage({
    [APP_DATA_VERSION_KEY]: '3.0',
    gridpay_demo_subscribers: 'leave for newer app',
  });

  assert.equal(initializeAppDataVersion(storage), false);
  assert.equal(storage.getItem(APP_DATA_VERSION_KEY), '3.0');
  assert.equal(storage.getItem('gridpay_demo_subscribers'), 'leave for newer app');
});

test('demo reset clears only known GridPay storage and initializes the current version', () => {
  const storage = createStorage({
    [APP_DATA_VERSION_KEY]: '1.0',
    gridpay_auth_token: 'token',
    gridpay_language: 'ar',
    gridpay_currency_label: 'LBP',
    gridpay_demo_bills: 'old bills',
    unrelated_app_key: 'keep',
  });

  clearAppStorageForDemoReset(storage);

  assert.equal(storage.getItem(APP_DATA_VERSION_KEY), APP_DATA_VERSION);
  assert.equal(storage.getItem('gridpay_auth_token'), null);
  assert.equal(storage.getItem('gridpay_language'), null);
  assert.equal(storage.getItem('gridpay_currency_label'), null);
  assert.equal(storage.getItem('gridpay_demo_bills'), null);
  assert.equal(storage.getItem('unrelated_app_key'), 'keep');
});
