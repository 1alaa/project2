import assert from 'node:assert/strict';
import test from 'node:test';
import { DEMO_SUBSCRIBERS, replaceDemoData } from '../src/services/demoData.service.js';

test('demo replacement inserts only metered subscriber records with consistent reading history', async () => {
  const statements = [];
  let nextId = 1;
  let billCount = 0;
  const client = {
    async query(sql, params = []) {
      statements.push({ sql, params });
      if (sql.includes('DELETE FROM users')) {
        return { rowCount: 2, rows: [] };
      }
      if (sql.includes('SELECT price_per_kwh')) {
        return { rowCount: 1, rows: [{ price_per_kwh: 0.42 }] };
      }
      if (sql.includes('INSERT INTO users')) {
        assert.match(sql, /is_demo/);
        return { rowCount: 1, rows: [{ id: nextId++ }] };
      }
      if (sql.includes('INSERT INTO subscriptions')) {
        assert.match(sql, /'metered'/);
        return { rowCount: 1, rows: [{ id: nextId++ }] };
      }
      if (sql.includes('INSERT INTO bills')) {
        const [, , previous, current, consumed, rate, total, , paid, status, paidAt] = params;
        assert.equal(current - previous, consumed);
        assert.equal(Math.round(consumed * rate * 100) / 100, total);
        assert.ok(paid >= 0 && paid <= total);
        assert.equal(status === 'paid', paidAt !== null);
        billCount += 1;
        return { rowCount: 1, rows: [] };
      }
      if (sql.includes('UPDATE pricing_settings')) {
        return { rowCount: 1, rows: [] };
      }
      throw new Error(`Unexpected demo seed query: ${sql}`);
    },
  };

  const result = await replaceDemoData(client, 'hashed-demo-password');

  assert.equal(result.removed_subscribers, 2);
  assert.equal(result.subscribers, DEMO_SUBSCRIBERS.length);
  assert.equal(result.bills, DEMO_SUBSCRIBERS.length * 3);
  assert.equal(billCount, result.bills);
  assert.match(statements[0].sql, /role = 'subscriber' AND is_demo = TRUE/);
  assert.ok(DEMO_SUBSCRIBERS.every((subscriber) => subscriber.monthly_consumption.length === 3));
  assert.ok(DEMO_SUBSCRIBERS.some((subscriber) => subscriber.ampere_plan === null));
});
