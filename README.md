# Generator & Electricity Subscription Platform (GridPay Utility)

A full-stack utility billing and subscription management platform built for **CSCI426 (Phase 2)**. It enables generator owners (Admins) to manage subscribers, assign ampere plans (`5A`, `10A`, `15A`, `20A`, `30A`), generate monthly bills, track payments, and trigger notifications — while giving subscribers a clear self-service dashboard for their plan and billing history.

---

## Features

- **JWT & bcrypt Authentication:** Sign up and log in using either a **phone number** or **email** plus password.
- **Role-Based Access Control (RBAC):**
  - **Admin (Generator Owner):** Dashboard KPIs & 6-month revenue chart, full subscriber CRUD, subscription/ampere plan management, idempotent bulk monthly bill generation, one-click paid/unpaid toggle, print-ready receipts, and notification audit logs.
  - **Subscriber (Customer):** Personal subscription card, balance due KPIs, filterable monthly bill history, and printable payment receipts.
- **Relational PostgreSQL Schema:** Enforces unique phone numbers, case-insensitive unique emails, single active subscription per user, unique `(subscription_id, billing_month)` bills, and `paid_at` status consistency.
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
│   │   └── initDb.js                       # Idempotent schema + demo seed runner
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
npm run db:init     # Applies schema.sql and seeds demo admin/subscribers/bills
npm run dev         # Starts Express server on http://localhost:5000
```

> **Note:** On Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp`.

### 3. Configure & Run Frontend

```bash
cd frontend
cp .env.example .env
# Confirm VITE_API_BASE_URL=http://localhost:5000/api

npm install
npm run dev         # Starts Vite dev server on http://localhost:5173/project2/
```

---

## Default Demo Credentials (Seeded by `npm run db:init`)

| Role | Phone Number | Email | Password (default env) |
|---|---|---|---|
| Admin (Owner) | `+96170000001` | `admin@gridpay.local` | `ChangeMeAdmin123!` |
| Subscriber (Active 10A) | `+96170100101` | `karim.haddad@example.com` | `ChangeMeUser123!` |
| Subscriber (Active 15A) | `+96170100102` | `nadia.khoury@example.com` | `ChangeMeUser123!` |
| Subscriber (Suspended 5A) | `+96170100106` | *(phone only)* | `ChangeMeUser123!` |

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
| `PATCH` | `/api/bills/:id/status` | Mark bill `paid` or `unpaid` (triggers `bill_paid` on payment) |
| `DELETE` | `/api/bills/:id` | Delete a bill |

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
5. Set environment variables: `NODE_ENV=production`, `DATABASE_URL`, `PG_SSL=true`, `JWT_SECRET`, `CORS_ORIGINS=https://1alaa.github.io`, `NOTIFICATION_MODE=mock` (or `smtp` with SMTP vars).
6. Run `npm run db:init` once via the platform shell to apply `schema.sql` and optional seed data.

### Frontend (GitHub Pages)

1. Enable **GitHub Pages** in repository settings -> Source: **GitHub Actions**.
2. Add repository variable `VITE_API_BASE_URL` (e.g., `https://your-api.onrender.com/api`).
3. Push changes inside `frontend/` to `main` — the workflow deploys `frontend/dist` automatically.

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
