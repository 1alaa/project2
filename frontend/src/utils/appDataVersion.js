export const APP_DATA_VERSION = '2.0';
export const APP_DATA_VERSION_KEY = 'app_data_version';

const LEGACY_APP_DATA_KEYS = [
  'gridpay_demo_subscribers',
  'gridpay_demo_bills',
  'gridpay_reading_history',
  'gridpay_currency_label',
  'gridpay_fixed_fee_by_amp',
  'gridpay_enable_fixed_amp_fee',
];

const APP_STORAGE_KEYS = [
  'gridpay_auth_token',
  'gridpay_language',
  ...LEGACY_APP_DATA_KEYS,
];

function compareVersions(left, right) {
  const leftParts = left.split('.').map(Number);
  const rightParts = right.split('.').map(Number);
  const maxLength = Math.max(leftParts.length, rightParts.length);

  for (let index = 0; index < maxLength; index += 1) {
    const leftPart = leftParts[index] ?? 0;
    const rightPart = rightParts[index] ?? 0;
    if (!Number.isInteger(leftPart) || !Number.isInteger(rightPart)) return null;
    if (leftPart !== rightPart) return leftPart < rightPart ? -1 : 1;
  }
  return 0;
}

export function initializeAppDataVersion(storage) {
  try {
    const targetStorage = storage ?? window.localStorage;
    const savedVersion = targetStorage.getItem(APP_DATA_VERSION_KEY);
    const comparison = savedVersion === null ? -1 : compareVersions(savedVersion, APP_DATA_VERSION);

    if (comparison === null || comparison < 0) {
      LEGACY_APP_DATA_KEYS.forEach((key) => targetStorage.removeItem(key));
      targetStorage.setItem(APP_DATA_VERSION_KEY, APP_DATA_VERSION);
      return true;
    }
    return false;
  } catch (error) {
    console.error('[storage] Unable to initialize app data version:', error);
    return false;
  }
}

export function clearAppStorageForDemoReset(storage) {
  const targetStorage = storage ?? window.localStorage;
  APP_STORAGE_KEYS.forEach((key) => targetStorage.removeItem(key));
  targetStorage.removeItem(APP_DATA_VERSION_KEY);
  initializeAppDataVersion(targetStorage);
}
