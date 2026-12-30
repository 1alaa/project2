-- Generator & Electricity Subscription Platform
-- PostgreSQL Schema (CSCI426 Phase 2)

CREATE TABLE IF NOT EXISTS users (
    id            SERIAL PRIMARY KEY,
    full_name     VARCHAR(120) NOT NULL CHECK (char_length(trim(full_name)) >= 2),
    phone_number  VARCHAR(25)  NOT NULL UNIQUE,
    email         VARCHAR(160),
    password_hash TEXT         NOT NULL,
    role          VARCHAR(20)  NOT NULL DEFAULT 'subscriber'
                  CHECK (role IN ('admin', 'subscriber')),
    is_demo       BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

ALTER TABLE users
    ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT FALSE;

UPDATE users
SET is_demo = TRUE
WHERE role = 'subscriber'
  AND phone_number IN (
    '+96170100101',
    '+96170100102',
    '+96170100103',
    '+96170100104',
    '+96170100105',
    '+96170100106',
    '+96170100107'
  );

-- Enforce case-insensitive uniqueness for non-null emails
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower
    ON users (LOWER(email))
    WHERE email IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_users_role ON users (role);


CREATE TABLE IF NOT EXISTS subscriptions (
    id                 SERIAL PRIMARY KEY,
    subscriber_id      INTEGER       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    ampere_plan        VARCHAR(10)   NULL
                       CHECK (ampere_plan IS NULL OR ampere_plan ~ '^[0-9]+A$'),
    monthly_fee        NUMERIC(10,2) NOT NULL CHECK (monthly_fee >= 0),
    billing_type       VARCHAR(15)   NOT NULL DEFAULT 'fixed'
                       CHECK (billing_type IN ('fixed', 'metered')),
    phase_type         VARCHAR(15)   NOT NULL DEFAULT 'single'
                       CHECK (phase_type IN ('single', 'three_phase')),
    meter_number       VARCHAR(50)   NULL,
    meter_max_value    NUMERIC(12,2) NOT NULL DEFAULT 99999
                       CHECK (meter_max_value > 0),
    last_meter_reading NUMERIC(12,2) NOT NULL DEFAULT 0
                       CHECK (last_meter_reading >= 0),
    last_updated_date  DATE          NULL,
    previous_balance  NUMERIC(12,2) NOT NULL DEFAULT 0
                       CHECK (previous_balance >= 0),
    kwh_rate_override  NUMERIC(10,4) NULL
                       CHECK (kwh_rate_override IS NULL OR kwh_rate_override >= 0),
    is_mountain_zone   BOOLEAN       NOT NULL DEFAULT FALSE,
    note               TEXT          NULL,
    start_date         DATE          NOT NULL DEFAULT CURRENT_DATE,
    status             VARCHAR(20)   NOT NULL DEFAULT 'active'
                       CHECK (status IN ('active', 'suspended')),
    created_at         TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_subscriptions_ampere_plan_required
        CHECK (billing_type = 'metered' OR ampere_plan IS NOT NULL)
);

ALTER TABLE subscriptions
    ALTER COLUMN ampere_plan DROP NOT NULL,
    ADD COLUMN IF NOT EXISTS note TEXT;

ALTER TABLE subscriptions
    DROP CONSTRAINT IF EXISTS chk_subscriptions_ampere_plan_required;

ALTER TABLE subscriptions
    ADD CONSTRAINT chk_subscriptions_ampere_plan_required
    CHECK (billing_type = 'metered' OR ampere_plan IS NOT NULL);

-- Prevent a subscriber from having more than one active subscription simultaneously
CREATE UNIQUE INDEX IF NOT EXISTS idx_subscriptions_one_active_per_user
    ON subscriptions (subscriber_id)
    WHERE status = 'active';

CREATE UNIQUE INDEX IF NOT EXISTS idx_subscriptions_meter_number
    ON subscriptions (LOWER(meter_number))
    WHERE meter_number IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions (status);
CREATE INDEX IF NOT EXISTS idx_subscriptions_subscriber_id ON subscriptions (subscriber_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_billing_type ON subscriptions (billing_type);


CREATE TABLE IF NOT EXISTS monthly_tariffs (
    id                     SERIAL PRIMARY KEY,
    billing_month          CHAR(7)       NOT NULL UNIQUE
                           CHECK (billing_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
    kwh_rate               NUMERIC(10,4) NOT NULL CHECK (kwh_rate >= 0),
    mountain_surcharge_pct NUMERIC(5,2)  NOT NULL DEFAULT 10.00
                           CHECK (mountain_surcharge_pct >= 0 AND mountain_surcharge_pct <= 100),
    exchange_rate          NUMERIC(12,2) NULL CHECK (exchange_rate IS NULL OR exchange_rate > 0),
    notes                  TEXT          NULL,
    created_at             TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);


CREATE TABLE IF NOT EXISTS bills (
    id               SERIAL PRIMARY KEY,
    subscription_id  INTEGER       NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
    billing_month    CHAR(7)       NOT NULL CHECK (billing_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
    billing_type     VARCHAR(15)   NOT NULL DEFAULT 'fixed'
                     CHECK (billing_type IN ('fixed', 'metered')),
    previous_reading NUMERIC(12,2) NULL CHECK (previous_reading IS NULL OR previous_reading >= 0),
    current_reading  NUMERIC(12,2) NULL CHECK (current_reading IS NULL OR current_reading >= 0),
    kwh_consumed     NUMERIC(12,2) NULL CHECK (kwh_consumed IS NULL OR kwh_consumed >= 0),
    kwh_rate_applied NUMERIC(10,4) NULL CHECK (kwh_rate_applied IS NULL OR kwh_rate_applied >= 0),
    consumption_cost_applied NUMERIC(10,2) NOT NULL DEFAULT 0
                     CHECK (consumption_cost_applied >= 0),
    base_fee_applied NUMERIC(10,2) NULL CHECK (base_fee_applied IS NULL OR base_fee_applied >= 0),
    reading_type     VARCHAR(20)   NULL
                     CHECK (reading_type IS NULL OR reading_type IN ('actual', 'estimated', 'rollover', 'replacement')),
    is_anomaly       BOOLEAN       NOT NULL DEFAULT FALSE,
    notes            TEXT          NULL,
    amount_due       NUMERIC(10,2) NOT NULL CHECK (amount_due >= 0),
    payment_status   VARCHAR(10)   NOT NULL DEFAULT 'unpaid'
                     CHECK (payment_status IN ('paid', 'unpaid')),
    paid_at          TIMESTAMPTZ   NULL,
    created_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

    -- Prevent duplicate bills for the same subscription and month
    CONSTRAINT uq_bills_subscription_month UNIQUE (subscription_id, billing_month),

    -- Guarantee paid_at consistency with payment_status
    CONSTRAINT chk_bills_paid_at_consistency CHECK (
        (payment_status = 'paid'   AND paid_at IS NOT NULL) OR
        (payment_status = 'unpaid' AND paid_at IS NULL)
    )
);

ALTER TABLE subscriptions
    ADD COLUMN IF NOT EXISTS last_updated_date DATE,
    ADD COLUMN IF NOT EXISTS previous_balance NUMERIC(12,2) NOT NULL DEFAULT 0;

ALTER TABLE bills
    ADD COLUMN IF NOT EXISTS arrears_applied NUMERIC(10,2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS consumption_cost_applied NUMERIC(10,2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS paid_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS meter_number_applied VARCHAR(50),
    ADD COLUMN IF NOT EXISTS meter_number_previous VARCHAR(50);

UPDATE bills SET paid_amount = amount_due WHERE payment_status = 'paid' AND paid_amount = 0;
UPDATE bills
SET consumption_cost_applied = ROUND(kwh_consumed * kwh_rate_applied, 2)
WHERE billing_type = 'metered'
  AND consumption_cost_applied = 0
  AND kwh_consumed IS NOT NULL
  AND kwh_rate_applied IS NOT NULL;

ALTER TABLE bills DROP CONSTRAINT IF EXISTS bills_payment_status_check;
ALTER TABLE bills DROP CONSTRAINT IF EXISTS chk_bills_paid_at_consistency;
ALTER TABLE bills ADD CONSTRAINT bills_payment_status_check
    CHECK (payment_status IN ('paid', 'unpaid', 'partial'));
ALTER TABLE bills ADD CONSTRAINT chk_bills_paid_at_consistency CHECK (
    (payment_status = 'paid' AND paid_at IS NOT NULL AND paid_amount = amount_due) OR
    (payment_status = 'unpaid' AND paid_at IS NULL AND paid_amount = 0) OR
    (payment_status = 'partial' AND paid_at IS NULL AND paid_amount > 0 AND paid_amount < amount_due)
);
ALTER TABLE bills DROP CONSTRAINT IF EXISTS chk_bills_paid_amount;
ALTER TABLE bills ADD CONSTRAINT chk_bills_paid_amount
    CHECK (paid_amount >= 0 AND paid_amount <= amount_due);

CREATE INDEX IF NOT EXISTS idx_bills_subscription_id ON bills (subscription_id);
CREATE INDEX IF NOT EXISTS idx_bills_billing_month   ON bills (billing_month DESC);
CREATE INDEX IF NOT EXISTS idx_bills_payment_status  ON bills (payment_status);


-- Optional bonus table: audit log for Email / SMS notification triggers
CREATE TABLE IF NOT EXISTS notification_logs (
    id         SERIAL PRIMARY KEY,
    user_id    INTEGER      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    bill_id    INTEGER      NULL     REFERENCES bills(id) ON DELETE SET NULL,
    channel    VARCHAR(10)  NOT NULL CHECK (channel IN ('email', 'sms')),
    event_type VARCHAR(30)  NOT NULL CHECK (event_type IN ('bill_generated', 'bill_paid')),
    recipient  VARCHAR(160) NOT NULL,
    status     VARCHAR(15)  NOT NULL CHECK (status IN ('sent', 'mocked', 'failed')),
    payload    JSONB        NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notification_logs_created_at ON notification_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notification_logs_user_id ON notification_logs (user_id);
CREATE INDEX IF NOT EXISTS idx_notification_logs_bill_id ON notification_logs (bill_id);

CREATE TABLE IF NOT EXISTS pricing_settings (
    id                SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    price_per_kwh     NUMERIC(10,4) NOT NULL DEFAULT 0.42
                      CHECK (price_per_kwh >= 0),
    fixed_fee_by_amp  JSONB NOT NULL DEFAULT
                      '{"5A":35,"10A":65,"15A":95,"20A":125,"30A":180}'::jsonb,
    enable_fixed_amp_fee BOOLEAN NOT NULL DEFAULT FALSE,
    currency_label    VARCHAR(12) NOT NULL DEFAULT '$'
);

ALTER TABLE pricing_settings
    ADD COLUMN IF NOT EXISTS enable_fixed_amp_fee BOOLEAN NOT NULL DEFAULT FALSE;

INSERT INTO pricing_settings (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- Security defense-in-depth for Supabase (Express connects directly via postgres role;
-- enabling RLS with no public policies blocks direct unauthenticated Data API access).
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE monthly_tariffs ENABLE ROW LEVEL SECURITY;
ALTER TABLE bills ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE pricing_settings ENABLE ROW LEVEL SECURITY;
