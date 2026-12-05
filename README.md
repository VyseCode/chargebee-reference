# Morrow Billing

A Chargebee-inspired subscription billing reference console built with Next.js, React, TypeScript, Tailwind CSS, Mongoose, and Zod. The workspace uses fictional Orbit Labs data and original Morrow branding.

## What’s included

- Subscription, plan, customer, invoice, transaction, dunning, coupon, and revenue analytics workspaces.
- CRUD for plans and customers; create, change plan, pause, resume, cancel, and delete eligible subscriptions.
- Invoice creation, detail view, simulated paid/void statuses, and payment attempt history.
- Simulated payment retries and dunning schedules, with recovery reflected in invoices and subscriptions.
- Search, status filters, pagination, responsive layouts, and loading/error/empty states.
- MongoDB-backed records with a safe, repeatable seed that only upserts missing demo records.

## Local setup

Requirements: Node.js 22+, npm, and MongoDB running locally.

```bash
npm install
cp .env.example .env.local
npm run seed
npm run dev
```

Open [http://127.0.0.1:4016](http://127.0.0.1:4016). The default database is `chargebee_ref` at `mongodb://127.0.0.1:27017/chargebee_ref`. Set `MONGODB_URI` in `.env.local` to use another local MongoDB address/database. The seed script reads `.env.local` and `.env`.

The dev and production scripts bind to `127.0.0.1` only. To serve the production build:

```bash
npm run build
npm run start
```

## Demo safety

This is a local reference app, not a payment processor. Payment attempts, retries, invoice status changes, and dunning actions only update demo records in MongoDB. There are no gateway integrations, real card charges, credentials, or financial advice. The UI displays a `LOCAL DEMO` badge and uses fictional names and payment methods.

## Verification

```bash
npm run lint
npm run typecheck
npm run build
npm run seed
npm run smoke:browser
```

Run the browser smoke after starting the production server on port 4016. It uses the installed Google Chrome binary at `/usr/bin/google-chrome`; set `CHROME_EXECUTABLE_PATH` if Chrome is elsewhere. The smoke exercises subscription pause/resume/plan changes/cancellation, create/delete flows for customers/plans/subscriptions, invoice paid/void states, dunning recovery, reload persistence, and browser/runtime error checks. It removes its temporary customer, plan, and subscription. Its invoice/payment and recovered-dunning demo actions remain persisted; rerunning is safe and reuses its void invoice fixture. The seed is intentionally non-destructive and will not restore records changed by a demo action.

## Structure

- `src/models/` — Mongoose models for customers, plans, subscriptions, invoices, transactions, coupons, and dunning cases.
- `src/schemas/` — Zod request validation.
- `src/lib/db.ts` — cached MongoDB connection.
- `src/services/billing.ts` — query, CRUD, analytics, invoice, and simulation rules.
- `src/app/api/` — thin resource and overview route handlers.
- `src/components/` — console navigation, billing workspaces, forms, and SVG charts.
- `scripts/seed.ts` — idempotent fixture seeding.
- `scripts/browser-smoke.ts` — local production-browser workflow check.

All monetary amounts are stored as integer cents. The API supports `GET /api/overview`, list/search/filter/pagination at `/api/{resource}`, and create/update/delete at `/api/{resource}/{id}` where supported.
