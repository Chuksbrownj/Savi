# Savi Laundry Management Platform

Savi is a multi-interface laundry operations platform with one shared data model and three role-specific web applications:

- **Customer** (`apps/customer`, port 3002) — browse/book laundry, submit pickup details, track orders.
- **Business** (`apps/business_web`, port 3001) — control orders, payments, processing stages and rider assignments.
- **Dispatch** (`apps/dispatch`, port 3003) — receive business-assigned pickup/delivery jobs and complete them.
- **API** (`apps/api`, port 3333) — Next.js route handlers and integrations.

> Current implementation note: all four applications are **Next.js/React**, not Flutter/NestJS. The Prisma schema is the intended PostgreSQL domain model. See `AUDIT_REPORT.md` for the gap analysis and recommended next steps.

## Core operating rules

1. The business controls every dispatch movement; riders cannot self-assign.
2. Customer payments go to the business; rider settlement is separate.
3. Pickup and return delivery may be platform dispatch, one-way dispatch, or customer-arranged.
4. Payment state and business approval must be checked server-side before protected transitions.
5. The customer app is public; business and dispatch apps require private role-based authentication before production.

## Local development

Prerequisites: Node.js 20+ and pnpm 9+.

```bash
cp .env.example .env
pnpm install
pnpm --filter customer dev
pnpm --filter business_web dev
pnpm --filter dispatch dev
pnpm --filter api dev
```

Database setup (after configuring `DATABASE_URL`):

```bash
pnpm exec prisma generate
pnpm exec prisma migrate dev
pnpm db:seed
```

Do not use production credentials locally and never commit `.env`.

## Production gate

The current repository is a development prototype. Before production, implement the items marked **P0** in `AUDIT_REPORT.md`, especially authentication/RBAC, real order APIs, server-side workflow validation, payment webhooks, migrations, and end-to-end tests.


## Build phases
See `PHASE_5.md` for the current Dispatch Engine implementation.
