# Rez Commerce

Single-vendor fashion e-commerce storefront and admin dashboard. **Rez Commerce** is the working name; the final brand identity is still to be decided.

Current implementation covers the application foundation, Better Auth authentication and role guards, the product/category/variant REST API, the admin catalog UI, secure product image uploads to Supabase Storage, storefront and cart flows, address management, transactional checkout order creation, Midtrans Sandbox payment APIs, and the demo checkout and payment status UI. Customer order pages and admin order management are planned work tracked in `docs/TASKS.md`.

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

```bash
bun run db:generate
bun run db:migrate
bun run storage:setup
bun run storage:check
bun run dev
```

Open `http://localhost:3000`.

## Scripts

- `bun run dev` — start development server
- `bun run build` / `bun run start` — production build and server
- `bun run lint` — ESLint
- `bun run typecheck` — TypeScript check
- `bun run test` — Bun test suite
- `bun run db:check` — database connectivity check
- `bun run db:seed` — seed development data
- `bun run storage:cleanup` — remove unconfirmed generated product image objects
- `bun run admin:grant -- user@example.com` — grant admin role in local development

## Authentication and Roles

Better Auth runs at `/api/auth/*`. Public registration always creates a `customer`; the `role` field is server-controlled and cannot be granted through registration or profile updates. To create an admin locally, register first and run:

```bash
bun run admin:grant -- user@example.com
```

The provisioning script refuses to run when `NODE_ENV=production`. Application REST endpoints live under `/api/v1` and are documented in `docs/API.md`.
