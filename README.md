# Smart Finance

A Next.js 16 + TypeScript + MySQL + Prisma personal finance management platform with subscription-based feature access control, dynamic blog management, and an administration panel.

## Included Features

- **Public Website**: Connected scrollable landing page (`/`), Features (`/features`), About (`/about`), Pricing (`/pricing`), Blog (`/blog`, `/blog/[slug]`, `/sitemap.xml`), and Contact (`/contact`).
- **Authentication**: Registration and login with `bcryptjs` password hashing and HTTP-only signed HS256 JWT cookies (`sf_session`). Newly registered users automatically receive an `ACTIVE` **Free** subscription.
- **Core Finance Workspace**:
  - Dashboard (`/dashboard`) with KPI totals, savings rate, category spending breakdown, budget health, subscription status card, and usage meters.
  - Transactions (`/transactions`) with income/expense logging, auto-filtered categories, search/filter, and deletion.
  - Monthly Budgets (`/budgets`) with automatic monthly expense aggregation and progress tracking.
  - Accounts (`/accounts`) for Cash, Bank, and Digital Wallet accounts with live combined balance and inline balance editing.
  - Settings (`/settings`) for display name and preferred currency.
- **Subscription & Access Control**:
  - Database-driven plans (`Free`, `Plus`, `Pro`, `Business`) with Monthly/Yearly pricing and 20% yearly savings.
  - Server-side entitlement checks and **InnoDB row-locked** (`SELECT ... FOR UPDATE`) concurrency-safe usage limits.
  - Server-gated **CSV Export** (`GET /api/exports/csv`, `Plus+`) and **Advanced Analytics** (`GET /api/analytics/advanced`, `Pro+`).
  - Checkout (`/checkout`) and User Subscription management (`/subscription`).
- **Admin Dashboard** (`role = ADMIN` only):
  - Overview (`/admin`), Blog Management (`/admin/blog`), and Plan / Subscription / Payment Management (`/admin/plans`).

## Requirements

- Node.js 20.9+ (tested on Node.js 24 LTS)
- MySQL 8.4 (InnoDB storage engine required for ACID transactions, foreign keys, and row-level locking)
- npm

## 1. Database & Environment Setup

1. Create a MySQL database named `smart_finance` with `utf8mb4_unicode_ci` collation.
   - Ensure `InnoDB` is enabled (all application tables in `smart_finance` use `InnoDB`).
2. Copy `.env.example` to `.env` and set:
   ```env
   DATABASE_URL="mysql://root:@127.0.0.1:3306/smart_finance"
   AUTH_SECRET="replace-with-a-long-random-secret-at-least-32-characters"
   APP_URL="http://localhost:3000"
   ```
   Never commit `.env` or expose secrets.

## 2. Installation, Migrations & Seeding

```bash
npm install
npx prisma generate
npx prisma migrate deploy
npm run db:seed
npx tsx prisma/backfill-subscriptions.ts
```

- `npm run db:seed` idempotently seeds default transaction categories, blog categories, starter blog articles, and the 4 subscription plans.
- `npx tsx prisma/backfill-subscriptions.ts` idempotently populates plan limits/entitlements (only where `entitlementsJson IS NULL`) and assigns an `ACTIVE` Free plan to any existing user without a subscription.

## 3. Startup & Build Commands

```bash
# Development server (uses WASM SWC + Webpack for Windows Smart App Control compatibility)
npm run dev

# Production build
npm run build

# Start production server
npm run start

# Lint & Prisma validation
npm run lint
npx prisma validate
```

Open [http://localhost:3000](http://localhost:3000).

## 4. Subscription Plans, Limits & Workflows

| Feature | Free | Plus | Pro | Business |
|---|---:|---:|---:|---:|
| Monthly Price | \$0 | \$5.99 | \$11.99 | \$24.99 |
| Yearly Price | \$0 | \$57.50 | \$115.00 | \$240.00 |
| Financial Accounts | 1 | 5 | Unlimited | Unlimited |
| Monthly Budgets (per calendar month) | 3 | Unlimited | Unlimited | Unlimited |
| CSV Export (`GET /api/exports/csv`) | No | Yes | Yes | Yes |
| Advanced Analytics (`GET /api/analytics/advanced`) | No | No | Yes | Yes |
| Savings Goals / PDF-Excel / Team Modules | Upcoming | Upcoming | Upcoming | Upcoming |

### Subscription & Checkout Workflow
1. New users registering via `/register` automatically receive an `ACTIVE` **Free** subscription (`paymentVerified = false`, no `Payment` record, logged in `SubscriptionHistory`).
2. Selecting a paid plan on `/pricing` preserves `?plan=<slug>&interval=<MONTHLY|YEARLY>` across `/register` and `/login`, then redirects to `/checkout`.
3. Submitting checkout creates a `PENDING_APPROVAL` subscription and a `PENDING` payment record using server-calculated database prices.
4. **Paid plans are never activated automatically.** The user remains on their existing active plan (e.g., Free) until a payment is verified or approved by an administrator.
5. Downgrading or cancelling preserves all existing financial records; users can still view, edit, and delete existing accounts/budgets, and are only prevented from creating additional records above their plan limit.

### Checkout & Payment Limitations
- **ABA PayWay is not yet configured.** The `Payment` table and `PaymentProvider.ABA_PAYWAY` enum are prepared for future integration, but live online payments and webhook signature verification are not active yet.
- Do not simulate or bypass payment verification. Use authorized administrator approval or manual payment recording in `/admin/plans` until ABA PayWay credentials and verification hooks are configured.

## 5. Administrator Usage

1. Register a normal account, then promote it directly in MySQL/phpMyAdmin by setting `user.role = 'ADMIN'`. Never expose a public role-change endpoint.
2. Sign in and open:
   - **`/admin`** — Platform overview.
   - **`/admin/blog`** — Create, edit, preview, publish/unpublish, feature, and delete blog posts and categories, and upload featured images.
   - **`/admin/plans`** — Three tabs:
     - **Plans**: Create new plans or edit prices, numeric limits (`maxAccounts`, `maxMonthlyBudgets`, `maxTeamMembers`), implemented feature permissions, active status, and Most Popular highlight.
     - **Subscriptions**: Filter all subscriptions (`ACTIVE`, `PENDING_APPROVAL`, `EXPIRED`, `CANCELLED`), manually approve, cancel, or change plans with full `SubscriptionHistory` audit logging.
     - **Payments**: Review payment records, verify/fail pending payments idempotently, and record authorized manual payments.
