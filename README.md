# Rez Commerce

Single-vendor fashion e-commerce storefront and admin dashboard. **Rez Commerce** is the working name; the final brand identity is still to be decided.

Current implementation covers the storefront and customer shopping flows, Better Auth authentication and role guards, product/category/variant management, secure product image uploads to Supabase Storage, transactional checkout and Midtrans Sandbox payments, customer order history and receipts, admin order management and dashboard, wishlists, reviews, and product discovery. Remaining release-readiness checks are tracked in `docs/TASKS.md`.

## Stack

- Next.js 16 App Router, React 19, and TypeScript strict mode
- Tailwind CSS v4, shadcn/ui, and theme tokens defined in `src/app/globals.css`
- Plus Jakarta Sans and Playfair Display via `next/font`
- Prisma with Supabase PostgreSQL
- Better Auth for sessions and customer/admin roles
- Supabase Storage for product images
- Zod for boundary validation

## Documentation

- `docs/PRD.md` — product requirements and scope
- `docs/DESIGN.md` — visual direction, tokens, and UI rules
- `docs/API.md` — REST API conventions and endpoint contracts
- `docs/openapi.json` — OpenAPI 3.1 specification for application REST endpoints
- `docs/TASKS.md` — implementation checklist and current progress
- `AGENTS.md` — contribution and agent rules

## Getting Started

Use Bun (`bun@1.4.5`).

```bash
bun install
cp .env.example .env
```

Fill `.env` with the Supabase PostgreSQL connection strings, Better Auth secrets and URL, Supabase Storage URL, secret key, and bucket, the flat simulated shipping fee (`SIMULATED_SHIPPING_FEE`) in whole rupiah, and Midtrans Sandbox server key, signature secret key, and client key. Use sandbox keys only. Configure the public notification URL in Midtrans to `/api/v1/payments/midtrans/notification` (use a tunnel for local testing). Never commit `.env`.

`DATABASE_URL` is used by the application; `DIRECT_URL` is optional and is preferred by Prisma migrations when provided. `APP_URL` must be set to the canonical application origin in deployed environments so server-rendered storefront requests target the correct host. `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY` is public by design; all server and signature keys must remain private.

```bash
bun run db:generate
bun run db:migrate
bun run db:seed
bun run storage:setup
bun run storage:check
bun run dev
```

The seed command adds clearly named development-only placeholder catalog records and refuses to run with `NODE_ENV=production`. For deployment, configure the environment variables in the hosting platform, apply committed migrations with `bun run db:deploy`, configure the Supabase product-image bucket with `bun run storage:setup`, then build and start with `bun run build` and `bun run start`. Provision the first admin through a trusted local or operational process; `bun run admin:grant` is intentionally disabled in production. Midtrans must remain in Sandbox mode, with its notification URL pointed at the deployed `/api/v1/payments/midtrans/notification` endpoint. Do not deploy real payment credentials or enable production payment processing.

Open `http://localhost:3000`.

## Scripts

- `bun run dev` — start development server
- `bun run build` / `bun run start` — production build and server
- `bun run lint` — ESLint
- `bun run typecheck` — TypeScript check
- `bun run test` — Bun test suite
- `bun run db:check` — database connectivity check
- `bun run db:seed` — seed development data
- `bun run storage:setup` — create or update the public product image bucket
- `bun run storage:check` — check product image bucket configuration
- `bun run storage:cleanup` — remove unconfirmed generated product image objects
- `bun run admin:grant -- user@example.com` — grant admin role in local development

## Authentication and Roles

Better Auth runs at `/api/auth/*`. Public registration always creates a `customer`; the `role` field is server-controlled and cannot be granted through registration or profile updates. To create an admin locally, register first and run:

```bash
bun run admin:grant -- user@example.com
```

The provisioning script refuses to run when `NODE_ENV=production`. Application REST endpoints live under `/api/v1` and are documented in `docs/API.md`.
