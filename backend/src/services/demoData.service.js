const BILLING_MONTHS = 3;

export const DEMO_SUBSCRIBERS = [
  {
    full_name: 'Dalia Daher',
    phone_number: '+96170100101',
    email: 'dalia.daher@example.com',
    meter_number: 'MTR-301-001',
    ampere_plan: '10A',
    phase_type: 'single',
    initial_reading: 2345,
    previous_balance: 0,
    note: 'Digital meter; seal verified.',
    monthly_consumption: [128, 116, 137],
    payment_statuses: ['paid', 'partial', 'unpaid'],
  },
  {
    full_name: 'Samir Khoury',
    phone_number: '+96170100102',
    email: 'samir.khoury@example.com',
    meter_number: 'MTR-301-002',
    ampere_plan: '15A',
    phase_type: 'single',
    initial_reading: 6812,
    previous_balance: 12.5,
    note: 'Meter is installed near the main entrance.',
    monthly_consumption: [205, 192, 218],
    payment_statuses: ['paid', 'paid', 'partial'],
  },
  {
    full_name: 'Hiba Mansour',
    phone_number: '+96170100103',
    email: 'hiba.mansour@example.com',
    meter_number: 'MTR-301-003',
    ampere_plan: null,
    phase_type: 'single',
    initial_reading: 918,
    previous_balance: 0,
    note: 'Meter-only account; no ampere tier assigned.',
    monthly_consumption: [72, 84, 79],
    payment_statuses: ['paid', 'unpaid', 'unpaid'],
  },
  {
    full_name: 'Fadi Farah',
    phone_number: '+96170100104',
    email: 'fadi.farah@example.com',
    meter_number: 'MTR-301-004',
    ampere_plan: '20A',
    phase_type: 'three_phase',
    initial_reading: 4120,
    previous_balance: 0,
    note: null,
    monthly_consumption: [244, 231, 256],
    payment_statuses: ['paid', 'paid', 'paid'],
  },
  {
    full_name: 'Rana Nassar',
    phone_number: '+96170100105',
    email: 'rana.nassar@example.com',
    meter_number: 'MTR-301-005',
    ampere_plan: '5A',
    phase_type: 'single',
    initial_reading: 1526,
    previous_balance: 8,
    note: 'Meter cabinet access is shared with the building manager.',
    monthly_consumption: [61, 68, 65],
    payment_statuses: ['unpaid', 'partial', 'paid'],
  },
  {
    full_name: 'Nour Salameh',
    phone_number: '+96170100106',
    email: null,
    meter_number: 'MTR-301-006',
    ampere_plan: '10A',
    phase_type: 'single',
    initial_reading: 2870,
    previous_balance: 0,
    note: 'Phone contact preferred; no email address.',
    monthly_consumption: [102, 95, 111],
    payment_statuses: ['paid', 'paid', 'unpaid'],
  },
  {
    full_name: 'Youssef Daher',
    phone_number: '+96170100107',
    email: 'youssef.daher@example.com',
    meter_number: 'MTR-301-007',
    ampere_plan: '30A',
    phase_type: 'three_phase',
    initial_reading: 10345,
    previous_balance: 22,
    note: 'Three-phase service with a digital meter.',
    monthly_consumption: [318, 302, 337],
    payment_statuses: ['partial', 'paid', 'unpaid'],
  },
];

function getRecentMonths(count = BILLING_MONTHS) {
  const months = [];
  const now = new Date();
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1));
    months.push(`${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`);
  }
  return months;
}

function roundCurrency(amount) {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export async function replaceDemoData(client, demoPasswordHash) {
  const deletedUsers = await client.query(
    `DELETE FROM users
     WHERE role = 'subscriber' AND is_demo = TRUE`
  );

  await client.query(
    `UPDATE pricing_settings
     SET enable_fixed_amp_fee = FALSE
     WHERE id = 1`
  );

  const pricingResult = await client.query(
    'SELECT price_per_kwh FROM pricing_settings WHERE id = 1'
  );
  if (!pricingResult.rows[0]) {
    throw new Error('Pricing settings are missing; apply the database schema before seeding demo data.');
  }
  const demoKwhRate = Number(pricingResult.rows[0].price_per_kwh);

  const months = getRecentMonths();
  const currentDate = new Date();
  const today = currentDate.toISOString().slice(0, 10);
  let billCount = 0;

  for (const demo of DEMO_SUBSCRIBERS) {
    const userResult = await client.query(
      `INSERT INTO users (full_name, phone_number, email, password_hash, role, is_demo)
       VALUES ($1, $2, $3, $4, 'subscriber', TRUE)
       RETURNING id`,
      [demo.full_name, demo.phone_number, demo.email, demoPasswordHash]
    );
    const userId = userResult.rows[0]?.id;
    if (!userId) {
      throw new Error(`Unable to create demo subscriber ${demo.phone_number}.`);
    }

    const finalReading =
      demo.initial_reading + demo.monthly_consumption.reduce((total, usage) => total + usage, 0);
    const subscriptionResult = await client.query(
      `INSERT INTO subscriptions (
         subscriber_id, ampere_plan, monthly_fee, billing_type, phase_type,
         meter_number, meter_max_value, last_meter_reading, previous_balance,
         is_mountain_zone, start_date, status, note, last_updated_date
       )
       VALUES ($1, $2, 0, 'metered', $3, $4, 99999, $5, $6, FALSE, $7::date, 'active', $8, $9::date)
       RETURNING id`,
      [
        userId,
        demo.ampere_plan,
        demo.phase_type,
        demo.meter_number,
        finalReading,
        demo.previous_balance,
        `${months[0]}-01`,
        demo.note,
        today,
      ]
    );
    const subscriptionId = subscriptionResult.rows[0]?.id;
    if (!subscriptionId) {
      throw new Error(`Unable to create a subscription for demo subscriber ${demo.phone_number}.`);
    }

    let previousReading = demo.initial_reading;
    for (let index = 0; index < months.length; index += 1) {
      const consumption = demo.monthly_consumption[index];
      const currentReading = previousReading + consumption;
      const consumptionCost = roundCurrency(consumption * demoKwhRate);
      const status = demo.payment_statuses[index];
      const amountPaid =
        status === 'paid'
          ? consumptionCost
          : status === 'partial'
            ? roundCurrency(consumptionCost * 0.4)
            : 0;
      const issuedAt =
        index === months.length - 1
          ? currentDate.toISOString()
          : `${months[index]}-15T12:00:00.000Z`;
      const paidAt =
        status === 'paid'
          ? index === months.length - 1
            ? issuedAt
            : `${months[index]}-20T12:00:00.000Z`
          : null;

      await client.query(
        `INSERT INTO bills (
           subscription_id, billing_month, billing_type, previous_reading, current_reading,
           kwh_consumed, kwh_rate_applied, consumption_cost_applied, base_fee_applied,
           arrears_applied, meter_number_applied, meter_number_previous, reading_type,
           amount_due, paid_amount, payment_status, paid_at, created_at
         )
         VALUES ($1, $2, 'metered', $3, $4, $5, $6, $7, 0, 0, $8, $8, 'actual', $7, $9, $10, $11, $12::timestamptz)`,
        [
          subscriptionId,
          months[index],
          previousReading,
          currentReading,
          consumption,
          demoKwhRate,
          consumptionCost,
          demo.meter_number,
          amountPaid,
          status,
          paidAt,
          issuedAt,
        ]
      );
      billCount += 1;
      previousReading = currentReading;
    }
  }

  return {
    removed_subscribers: deletedUsers.rowCount,
    subscribers: DEMO_SUBSCRIBERS.length,
    bills: billCount,
  };
}
