-- Reference seed documentation for the Generator & Electricity Subscription Platform.
-- Prefer running `npm run db:init` (db/initDb.js), which hashes real bcrypt passwords
-- from environment variables and inserts idempotent demo users, subscriptions, and bills.

-- Example inspection queries after running `npm run db:init`:
-- SELECT id, full_name, phone_number, email, role, created_at FROM users ORDER BY id;
-- SELECT s.id, u.full_name, s.ampere_plan, s.monthly_fee, s.status FROM subscriptions s JOIN users u ON u.id = s.subscriber_id;
-- SELECT b.id, u.full_name, b.billing_month, b.amount_due, b.payment_status, b.paid_at FROM bills b JOIN subscriptions s ON s.id = b.subscription_id JOIN users u ON u.id = s.subscriber_id ORDER BY b.billing_month DESC, b.id;
