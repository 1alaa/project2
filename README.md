# Generator & Electricity Subscription Platform (GridPay Utility)

A full-stack utility billing and subscription management platform built for **CSCI426 (Phase 2)**. It enables generator owners (Admins) to manage subscribers, assign ampere plans (`5A`, `10A`, `15A`, `20A`, `30A`), generate monthly bills, track payments, and trigger notifications — while giving subscribers a clear self-service dashboard for their plan and billing history.

The app supports both fixed-ampere subscriptions and kWh meter billing, with English/Arabic UI and automatic LTR/RTL layout switching.

---

## Features

- **JWT & bcrypt Authentication:** Sign up and log in using either a **phone number** or **email** plus password.
- **Role-Based Access Control (RBAC):**
  - **Admin (Generator Owner):** Dashboard KPIs include month kWh usage, expected revenue, collected and pending amounts; manage subscriber plans, meter readings, pricing defaults, bills and notifications.
  - **Subscriber (Customer):** Personal subscription card, balance KPIs, filterable bill history, and bilingual printable receipts.
- **Metered Billing:** Monthly kWh readings are validated against the previous reading, calculated with a saved rate/fee/arrears snapshot, and stored as bill history. The fixed ampere fee is optional and defaults to off, so metered bills are kWh-only unless explicitly enabled. Deleting the latest meter bill rolls the reading back; later meter bills must be removed first.
- **Global Pricing Settings:** Configure fallback price per kWh, currency, and an optional fee by ampere tier. When enabled, that fee is included in new metered bills; when disabled, metered bills carry no fixed fee. Existing fixed-subscription billing and previously issued bill snapshots remain unchanged.
- **Demo Data Reset:** Administrators can replace tagged demo subscribers and their meter bills from Pricing Settings. Administrator and non-demo accounts are preserved; the reset signs out the current administrator and disables the optional fixed ampere fee.
- **Browser Data Versioning:** The frontend records `app_data_version = "2.0"` and removes only known legacy demo-cache keys when upgrading older browser data.
- **Bilingual UI:** Switch between Arabic and English; the choice persists in local storage and updates document language and RTL/LTR direction.
- **WhatsApp Bill Sharing:** Admin invoice receipts can create a prefilled WhatsApp message in the active UI language; sharing is user-initiated and does not auto-send.
- **Relational PostgreSQL Schema:** Enforces unique phone numbers, case-insensitive unique emails, single active subscription per user, unique `(subscription_id, billing_month)` bills, and consistent `paid`/`partial`/`unpaid` balances.
- **Validation & Error Handling:** Zod schema validation, centralized PostgreSQL error code mapping (`23505`, `23503`, `22P02`, `23514`), Helmet security headers, CORS allowlist, and auth rate limiting.
- **Notifications (Bonus):** Pluggable notification service supporting `mock` mode (console + PostgreSQL `notification_logs` audit table) and `smtp` mode via Nodemailer.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, React Router (`HashRouter`), Tailwind CSS, Recharts, Lucide Icons |
| Backend | Node.js (ESM), Express 4, Zod, JWT (`jsonwebtoken`), `bcryptjs`, Helmet, Nodemailer |
| Database | PostgreSQL 16 (`pg` connection pool) |
| Deployment | GitHub Pages (Frontend) + Render / Railway (Backend & PostgreSQL) |

---

## Project Structure

```text
project2/
├── .github/workflows/deploy-frontend.yml   # GitHub Pages auto-deploy
├── docker-compose.yml                      # Optional local PostgreSQL
├── README.md
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── db/
│   │   ├── schema.sql                      # PostgreSQL DDL
│   │   ├── seed.sql                        # Reference SQL seed data
│   │   └── initDb.js                       # Schema + tagged demo data seed runner
│   └── src/
│       ├── server.js
│       ├── app.js
│       ├── config/
│       ├── middleware/
│       ├── utils/
│       ├── validators/
│       ├── services/
│       ├── controllers/
│       └── routes/
└── frontend/
    ├── .env.example
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── api/
        ├── context/
        ├── utils/
        ├── components/
        └── pages/
```

---

## Local Setup

### Prerequisites

- **Node.js** `>= 18` (developed on `v24.13.0`)
- **PostgreSQL** `>= 14` (local install, Docker, Neon, Supabase, Render, or Railway)

### 1. Start PostgreSQL (Optional Docker)

```bash
docker compose up -d
```

### 2. Configure & Run Backend

```bash
cd backend
cp .env.example .env
# Edit .env with your DATABASE_URL and a strong JWT_SECRET

npm install
npm run db:init     # Applies schema.sql and replaces tagged demo accounts with meter-based examples
npm run dev         # Starts Express server on http://localhost:5001
```

> **Note:** On Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp`.
>
> `db:init` and the admin reset replace only subscribers tagged as demo data. The schema migration tags the known legacy seed accounts; administrator and non-demo accounts are preserved. Run the schema migration against a remote database only when you intend to apply the new demo marker and optional ampere-plan support.

### 3. Configure & Run Frontend

```bash
cd frontend
cp .env.example .env
# Confirm VITE_API_URL=http://localhost:5001/api

npm install
npm run dev         # Starts Vite dev server on http://localhost:5173/project2/
```

---

## Default Demo Credentials (Seeded by `npm run db:init`)

| Role | Phone Number | Email | Password (default env) |
|---|---|---|---|
| Admin (Owner) | `+96170000001` | `admin@gridpay.local` | `ChangeMeAdmin123!` |
| Subscriber (Metered 10A) | `+96170100101` | `dalia.daher@example.com` | `ChangeMeUser123!` |
| Subscriber (Metered 15A) | `+96170100102` | `samir.khoury@example.com` | `ChangeMeUser123!` |
| Subscriber (Meter-only) | `+96170100103` | `hiba.mansour@example.com` | `ChangeMeUser123!` |

Override seed credentials in `backend/.env` via `SEED_ADMIN_PASSWORD` and `SEED_DEMO_PASSWORD`.

---

## API Endpoints

**Base URL:** `/api` — Protected routes require `Authorization: Bearer <token>`.

### System & Authentication

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public | Server and database health check |
| `POST` | `/api/auth/signup` | Public | Register a new subscriber account |
| `POST` | `/api/auth/login` | Public | Log in using phone number or email + password |
| `GET` | `/api/auth/me` | Authenticated | Return current user profile & active plan summary |
| `POST` | `/api/auth/logout` | Authenticated | Stateless logout acknowledgement |

### Admin Endpoints (`role = 'admin'`)

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/admin/summary?month=YYYY-MM` | Revenue KPIs, unpaid balance, active load & 6-month trend |
| `GET` | `/api/admin/notifications` | Paginated audit log of Email/SMS notification triggers |
| `POST` | `/api/admin/reset-demo-data` | Replace tagged demo subscribers and meter bills (admin only) |
| `GET` | `/api/pricing-settings` | Read kWh rate, currency, ampere fees, and fixed-fee toggle (authenticated) |
| `PUT` | `/api/pricing-settings` | Update pricing settings; fixed ampere fee defaults to disabled |
| `GET` | `/api/subscribers` | Search/filter subscribers with active plan & balance |
| `GET` | `/api/subscribers/:id` | Subscriber profile, subscriptions, and bill history |
| `POST` | `/api/subscribers` | Create subscriber (with optional initial ampere plan) |
| `PATCH` | `/api/subscribers/:id` | Update subscriber details |
| `DELETE` | `/api/subscribers/:id` | Delete subscriber (cascades subscriptions & bills) |
| `GET` | `/api/subscriptions` | List subscriptions with filter by status/plan |
| `POST` | `/api/subscriptions` | Assign a new ampere plan subscription |
| `PATCH` | `/api/subscriptions/:id` | Update ampere plan, monthly fee, or status (`active`/`suspended`) |
| `DELETE` | `/api/subscriptions/:id` | Delete a subscription and its bills |
| `GET` | `/api/bills` | Filterable list of all bills |
| `GET` | `/api/bills/:id` | Single bill details for receipt view |
| `POST` | `/api/bills` | Create a single bill (triggers `bill_generated`) |
| `POST` | `/api/bills/generate-monthly` | Idempotent bulk bill generation for all active subscriptions |
| `GET` | `/api/bills/meter-sheet?month=YYYY-MM` | Load active metered subscriptions and applicable rates |
| `POST` | `/api/bills/meter-readings` | Validate readings, calculate and issue metered bills |
| `PATCH` | `/api/bills/:id/status` | Record a full, partial, or reversed payment |
| `DELETE` | `/api/bills/:id` | Delete a bill; latest metered bill deletion restores its previous reading |

### Subscriber Endpoints (`role = 'subscriber' | 'admin'`)

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/me/subscription` | Current user's subscription details and balance KPIs |
| `GET` | `/api/me/bills` | Current user's filterable monthly bill history |
| `GET` | `/api/me/bills/:id` | Single bill owned by the authenticated user |

---

## Deployment

### Backend (Render / Railway)

1. Point the service root directory to `backend`.
2. **Build Command:** `npm install`
3. **Start Command:** `npm start`
4. **Health Check Path:** `/api/health`
5. Set environment variables: `NODE_ENV=production`, `PORT=<platform-assigned-port>`, `DATABASE_URL`, `PG_SSL=true`, `JWT_SECRET`, `FRONTEND_URL=https://1alaa.github.io`, `CORS_ORIGINS=https://1alaa.github.io`, `NOTIFICATION_MODE=mock` (or `smtp` with SMTP vars).
6. Run `npm run db:init` once via the platform shell to apply `schema.sql` and optional seed data.

### Frontend (GitHub Pages)

1. Enable **GitHub Pages** in repository settings -> Source: **GitHub Actions**.
2. Add repository variable `VITE_API_URL` (e.g., `https://your-api.onrender.com/api`).
3. Push changes inside `frontend/` to `main` — the workflow deploys `frontend/dist` automatically.

### Deployment URLs

| Service | URL |
|---|---|
| Frontend | `https://1alaa.github.io/project2/` |
| Backend API | `https://<your-backend-service>.onrender.com` |
| PostgreSQL | `<hosted-postgresql-provider>` |

---

## Environment Variables

### Frontend (`frontend/.env`)

| Variable | Required | Description |
|---|---:|---|
| `VITE_API_URL` | Yes | Complete Express API base URL, including `/api`; local default: `http://localhost:5001/api` |
| `VITE_APP_NAME` | No | Browser title/display name |
| `VITE_CURRENCY_SYMBOL` | No | Currency symbol used by the UI |

### Backend (`backend/.env`)

| Variable | Required | Description |
|---|---:|---|
| `NODE_ENV` | Yes in production | Use `production` on hosted platforms |
| `PORT` | No | Port used by Express; defaults to `5001` |
| `DATABASE_URL` | Yes | PostgreSQL connection URL |
| `PG_SSL` | Yes for hosted PostgreSQL | Set `true` to enable SSL |
| `JWT_SECRET` | Yes | Strong random secret of at least 24 characters |
| `JWT_EXPIRES_IN` | No | Access-token lifetime, for example `7d` |
| `FRONTEND_URL` | Yes in production | GitHub Pages origin, for example `https://1alaa.github.io` |
| `CORS_ORIGINS` | No | Comma-separated additional allowed origins |
| `NOTIFICATION_MODE` | No | `mock` or `smtp` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Only for SMTP | Email notification provider settings |
| `SEED_*` variables | No | Optional demo/admin/collector seed credentials and zone |

Never commit real credentials or `.env` files. Use `backend/.env.example` and `frontend/.env.example` as templates.

---

## Screenshots

> Add screenshots of the live application here before final submission.

| View | Screenshot |
|---|---|
| Login Page | `![Login Page](docs/screenshots/login.png)` |
| Admin Dashboard | `![Admin Dashboard](docs/screenshots/admin-dashboard.png)` |
| Subscribers Management | `![Subscribers](docs/screenshots/admin-subscribers.png)` |
| Monthly Bills & Bulk Generation | `![Bills](docs/screenshots/admin-bills.png)` |
| Subscriber Dashboard | `![Subscriber Dashboard](docs/screenshots/subscriber-dashboard.png)` |
| Printable Receipt | `![Receipt](docs/screenshots/receipt.png)` |

---

## License

Academic project for **CSCI426 — Phase 2**.
