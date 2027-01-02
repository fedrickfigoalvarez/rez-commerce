# TASKS — Fashion E-Commerce Platform

> **Status:** Implementation checklist  
> **Companion documents:** `PRD.md`, `DESIGN.md`, and `API.md`  
> **Execution rule:** Work sequentially. Complete and verify a task before starting the next task unless a dependency explicitly allows parallel work.

---

## Agent Working Rules

1. Read `PRD.md`, `DESIGN.md`, and this file before making changes.
2. Inspect the existing repository before changing its structure or configuration.
3. Preserve existing working code and conventions where possible.
4. Use TypeScript strict mode; avoid `any`.
5. Keep route handlers, validation, business logic, and database access separated.
6. Use clear names and small functions. Apply DRY, KISS, YAGNI, and single-responsibility principles.
7. Do not add dependencies, features, or abstractions outside the requested scope without confirmation.
8. Validate all external input and handle expected errors explicitly.
9. Never hardcode secrets. Use environment variables and update `.env.example`.
10. After changes, run available lint, type checks, and relevant tests.
11. Do not mark a task complete unless its acceptance criteria have been checked.
12. If a requirement is ambiguous or a destructive change is needed, stop and ask before proceeding.
13. Do not implement future phases just because their folders or names are visible.
14. Report files changed, commands run, results, and known limitations after each task.

## Phase 0 — Repository Inspection and Project Setup

### Task 0.1 — Inspect existing repository
- [x] Inspect package manager, scripts, Next.js version, TypeScript configuration, Tailwind setup, and current folder structure.
- [x] Identify existing components and conventions.
- [x] Check whether the repository already contains agent instructions or design rules.
- [x] Report conflicts between the existing project and the PRD before making structural changes.

**Acceptance criteria**
- Existing structure and setup are documented.
- No unnecessary files or dependencies are added.
- Any compatibility concern is reported.

### Task 0.2 — Configure application foundation
- [x] Configure TypeScript strictness if not already enabled.
- [x] Confirm Tailwind works.
- [x] Configure path aliases if appropriate.
- [x] Add baseline scripts for lint, typecheck, and test where needed.
- [x] Create `.env.example` with placeholders only.
- [x] Verify the application runs.

**Acceptance criteria**
- Development server starts.
- Lint and typecheck scripts work.
- No real credentials are committed.

## Phase 1 — Database and Authentication

### Task 1.1 — Configure Supabase PostgreSQL and Prisma
- [x] Verify current compatibility between Next.js, Prisma, and the chosen PostgreSQL connection setup.
- [x] Configure database connection.
- [x] Configure Prisma schema and migrations.
- [x] Add a safe migration workflow.
- [x] Add a basic database connectivity check suitable for local development.

**Acceptance criteria**
- Application can connect to the intended Supabase PostgreSQL database.
- A test migration can be generated and applied.
- Database credentials remain server-only.

### Task 1.2 — Integrate Better Auth
- [x] Follow the current Better Auth Next.js integration.
- [x] Configure the database adapter/schema.
- [x] Configure required auth tables and migrations.
- [x] Configure session handling and environment variables.
- [x] Implement sign-up, sign-in, and sign-out UI.
- [x] Add useful loading, validation, and error states.

**Acceptance criteria**
- Customer can register, sign in, and sign out.
- Session persists according to the configured session behavior.
- Invalid credentials and validation failures show safe messages.
- No authentication secret is exposed to the client.

### Task 1.3 — Add role-based authorization
- [x] Add `customer` and `admin` roles using a server-controlled user field.
- [x] Define a safe admin provisioning process for development.
- [x] Add reusable server-side session and role guards.
- [x] Protect customer and admin routes.
- [x] Ensure public registration cannot assign admin role.

**Acceptance criteria**
- Guest cannot access protected routes or APIs.
- Customer cannot access admin APIs.
- Customer cannot change their own role through public endpoints.
- Admin role is verified on the server.

## Phase 2 — API Foundation

### Task 2.1 — Define REST API conventions
- [x] Establish `/api/v1` route convention.
- [x] Define standard success response.
- [x] Define standard error response and error codes.
- [x] Define validation and error-handling strategy.
- [x] Define pagination and filtering conventions.
- [x] Document authentication and authorization expectations.

**Acceptance criteria**
- Conventions are documented and used by the first endpoint.
- Validation errors and unexpected errors are distinguishable.
- Internal stack traces and database details are not returned.

### Task 2.2 — Add shared validation and API utilities
- [x] Add Zod schemas for common parameters and pagination.
- [x] Add small response helpers if they reduce duplication.
- [x] Add consistent error mapping.
- [x] Avoid generic abstractions that do not have multiple real use cases.

**Acceptance criteria**
- Invalid input is rejected at the API boundary.
- Response shape is consistent.
- Utility functions are typed and tested.

## Phase 3 — Catalog and Product Management

### Task 3.1 — Create category data model and API
- [x] Create category schema and migration.
- [x] Add public category listing.
- [x] Add admin create/update/archive operations as required.
- [x] Add validation and authorization.

**Acceptance criteria**
- Public users can list active categories.
- Only admins can mutate categories.
- Duplicate slugs are handled safely.

### Task 3.2 — Create product and variant data model
- [x] Create product schema.
- [x] Create product variant schema.
- [x] Add foreign keys, indexes, unique SKU constraint, and timestamps.
- [x] Define product and variant status behavior.
- [x] Add seed data for development if useful.

**Acceptance criteria**
- Product can have multiple variants.
- Stock is stored per variant.
- Duplicate SKU and invalid price/stock values are rejected.

### Task 3.3 — Implement product REST API
- [x] Implement public product listing.
- [x] Add pagination, search, category filter, price filter, size/color filter, and sorting.
- [x] Implement product detail endpoint.
- [x] Implement admin create/update/archive endpoints.
- [x] Validate all query parameters and request bodies.

**Acceptance criteria**
- Public API only returns active/published products.
- Admin mutations require admin authorization.
- Filters and sorting work together.
- Product details include available variants and images.
- API tests cover validation and authorization.

### Task 3.4 — Build admin catalog UI
- [x] Build product listing and empty/loading/error states.
- [x] Build create/edit product form.
- [x] Build category management UI.
- [x] Build variant management UI.
- [x] Add confirmation for destructive or archival actions.

**Acceptance criteria**
- Admin can manage products, categories, and variants through the UI.
- Form validation is understandable.
- UI does not replace server-side validation.

## Phase 4 — Supabase Storage

### Task 4.1 — Configure Supabase Storage client
- [x] Verify current `@supabase/supabase-js` Storage setup.
- [x] Configure server-only Supabase Storage client.
- [x] Add required environment variables to `.env.example`.
- [x] Create a public bucket for product images.
- [x] Add a small storage service with focused responsibilities.

**Acceptance criteria**
- Server can communicate with the configured Supabase Storage bucket.
- Secrets are not exposed in client bundles.
- Missing configuration produces a clear server-side error.

### Task 4.2 — Implement secure upload flow
- [x] Add admin-only signed upload URL endpoint.
- [x] Validate MIME type, file size, and generated object key.
- [x] Add upload confirmation endpoint.
- [x] Persist image metadata in PostgreSQL.
- [x] Support primary image and sort order.
- [x] Handle failed/abandoned uploads and image removal.

**Acceptance criteria**
- Only admins can request upload URLs.
- Browser uploads directly to Supabase Storage using a signed upload URL.
- Database stores metadata/object key, not image binary.
- Invalid files and unauthorized requests are rejected.
- Product images render using the public Supabase Storage URL.

### Task 4.3 — Integrate image management UI
- [x] Add image selection and upload progress.
- [x] Show preview after upload.
- [x] Support multiple images and primary image selection.
- [x] Support removal with confirmation.
- [x] Show useful upload failure messages.

**Acceptance criteria**
- Admin can upload and manage product images.
- Upload failures do not create misleading saved image records.

## Phase 5 — Storefront

### Task 5.1 — Build storefront shell
- [x] Implement responsive header and navigation.
- [x] Implement footer.
- [x] Implement mobile navigation.
- [x] Add consistent loading, error, and empty states.

**Acceptance criteria**
- Shared storefront shell works on mobile, tablet, and desktop.
- Navigation is keyboard accessible.

### Task 5.2 — Build homepage
- [x] Add hero/editorial section.
- [x] Add category navigation.
- [x] Add featured and latest products.
- [x] Add product card component.
- [x] Fetch product content from REST API.

**Acceptance criteria**
- No production catalog content is hardcoded.
- Product cards link to valid product detail pages.
- Layout follows `DESIGN.md`.

### Task 5.3 — Build catalog page
- [x] Add product grid.
- [x] Add search.
- [x] Add category, price, size, and color filters where available.
- [x] Add sorting and pagination.
- [x] Keep filter state reflected in URL query parameters where practical.

**Acceptance criteria**
- Search, filters, sorting, and pagination work.
- Empty and error states are present.
- Filtered results come from the API.

### Task 5.4 — Build product detail page
- [x] Add product image gallery.
- [x] Add size and color selectors.
- [x] Show selected variant availability.
- [x] Show price and product details.
- [x] Add quantity control and add-to-cart action.

**Acceptance criteria**
- Unavailable variants cannot be added to cart.
- Selected variant is explicit.
- Server revalidates stock when adding to cart.

## Phase 6 — Cart and Customer Account

### Task 6.1 — Create cart data model and API
- [x] Create cart and cart item schema.
- [x] Implement get current cart.
- [x] Implement add item (`POST /api/v1/cart/items`, needed by Task 5.4).
- [x] Implement update/remove item.
- [x] Validate ownership, variant status, quantity, and total quantity against stock for add item.
- [x] Return trusted item prices and totals in the add item response.

**Acceptance criteria**
- Cart is private to the signed-in customer.
- Cart items refer to variants.
- Client-supplied prices are ignored.
- Quantity cannot exceed available stock.

### Task 6.2 — Build cart UI
- [x] Build cart page and item rows.
- [x] Add quantity update and remove actions.
- [x] Add subtotal summary.
- [x] Add empty, loading, and error states.

**Acceptance criteria**
- [x] Cart UI reflects API state.
- [x] Price and subtotal are based on server response.
- [x] Customer can proceed to checkout — implemented in Task 7.4. The checkout button links to `/checkout` only when every cart item is active and has sufficient stock; otherwise it stays disabled.

**Follow-ups**
- [x] Header cart icon item count from `DESIGN.md` §4.1 — implemented in a separate PR outside Task 6.2. The header refreshes the signed-in user's cart count after add, update, remove, and checkout actions.

### Task 6.3 — Build profile and address management
- [x] Add customer profile page.
- [x] Create address schema and API.
- [x] Add address CRUD UI.
- [x] Add default address behavior.
- [x] Enforce ownership on every address operation.

**Acceptance criteria**
- Customer can manage their own addresses.
- Customer cannot read or mutate another user's address.
- Only one default address exists per customer.

### Task 6.4 — Wishlist (P1)
- [x] Create wishlist data model and API.
- [x] Add and remove product actions.
- [x] Build wishlist page.

**Acceptance criteria**
- Duplicate entries are prevented.
- Wishlist is private to its owner.

## Phase 7 — Checkout, Orders, and Simulated Payment

### Task 7.1 — Create order and payment data model
- [x] Create orders schema.
- [x] Create immutable order item snapshot schema.
- [x] Create payment schema.
- [x] Add status constraints and indexes.
- [x] Document allowed state transitions.

**Acceptance criteria**
- Payment status and order status are separate.
- Order item snapshots preserve purchase-time information.
- Schema supports the defined lifecycle.

### Task 7.2 — Implement transactional checkout
- [x] Validate customer and selected address.
- [x] Read cart items and current product/variant data.
- [x] Recalculate all prices and totals on the server.
- [x] Validate stock.
- [x] Create order and order item snapshots in a database transaction.
- [x] Deduct stock atomically.
- [x] Create pending payment record.
- [x] Clear purchased cart items only after successful transaction.
- [x] Add duplicate-submission protection.

**Acceptance criteria**
- Checkout cannot trust client totals.
- Insufficient stock prevents order creation.
- Partial orders are never created.
- Stock deduction and order creation are atomic.
- Concurrent checkout cannot oversell stock.

### Task 7.3 — Integrate Midtrans Sandbox payment
- [x] Verify current Midtrans Snap and webhook documentation.
- [x] Add sandbox keys to `.env.example` (placeholders only).
- [x] Create Snap token endpoint with customer ownership check.
- [x] Implement webhook with `signature_key` verification.
- [x] Reject invalid transitions and handle repeated notifications.
- [x] Implement idempotent stock restoration on failed/cancelled orders.
- [x] Test the webhook through a tunnel or deployed URL.

**Acceptance criteria**
- Sandbox only; no real money or real credentials.
- Payment state changes only on the server after signature verification.
- Repeated notifications cannot double-restock inventory.
- Payment and order statuses remain consistent.

### Task 7.4 — Build checkout and payment UI
- [x] Build address selection.
- [x] Build order summary.
- [x] Display flat-rate simulated shipping.
- [x] Open Midtrans Snap from the pay button.
- [x] Build success, pending, and failed screens labeled as demo.

**Acceptance criteria**
- [x] Customer can complete successful and failed sandbox payments — verified with Midtrans Sandbox Snap: BCA Virtual Account produced `paid` payment with `processing` order; declined credit card produced `failed` payment, `cancelled` order, and recorded stock restoration.
- [x] UI displays server-calculated totals and server-confirmed status.
- [x] Failure state explains what happened and what the customer can do next.

### Task 7.5 — Build customer order pages
- [x] Build order history.
- [x] Build order detail.
- [x] Display payment and fulfillment statuses separately.
- [x] Enforce ownership through the API.

**Acceptance criteria**
- [x] Customer sees only their own orders.
- [x] Order item snapshots display historical purchase data.

### Task 7.6 — Build printable receipt
- [x] Build receipt page for paid orders from order snapshots.
- [x] Add print styles and a print / "Save as PDF" button.
- [x] Mark it "DEMO - not proof of payment".

**Acceptance criteria**
- Only the owner or an admin can open the receipt.
- Totals match the order snapshot.

## Phase 8 — Admin Orders and Dashboard

### Task 8.1 — Implement admin order APIs
- [x] List and filter all orders.
- [x] View order details.
- [x] Implement allowed fulfillment status transitions.
- [x] Add pagination and search.

**Acceptance criteria**
- Admin-only access is enforced server-side.
- Invalid status transitions are rejected.
- Customer-facing order access remains isolated.

### Task 8.2 — Build admin order management UI
- [x] Build order table.
- [x] Build order detail view.
- [x] Add status update controls.
- [x] Add filters and search.
- [x] Add loading, empty, error, and confirmation states.

**Acceptance criteria**
- Admin can process eligible orders.
- UI reflects the server's authoritative status.

### Task 8.3 — Build admin dashboard summary
- [x] Add order count.
- [x] Add revenue from paid orders.
- [x] Add product count.
- [x] Add recent orders.
- [x] Add low-stock variants.
- [x] Add basic date filtering if practical.

**Acceptance criteria**
- Metrics are calculated from database records.
- Revenue excludes unpaid/failed payments.
- Dashboard does not display fabricated metrics.

## Phase 9 — Reviews and Product Discovery (P1)

### Task 9.1 — Implement reviews
- [x] Create review schema and API.
- [x] Enforce delivered-purchase eligibility.
- [x] Validate rating and content.
- [x] Prevent duplicate reviews according to the chosen policy.
- [x] Add moderation capability for admins.

**Acceptance criteria**
- Only eligible customers can submit reviews.
- Ratings are within 1–5.
- Invalid and duplicate submissions are rejected.

### Task 9.2 — Integrate reviews and discovery sections
- [x] Display product ratings and reviews.
- [x] Add featured/latest/best-selling sections based on real data.
- [x] Add empty states when data is unavailable.

**Acceptance criteria**
- Displayed ratings are derived from persisted reviews.
- Discovery sections do not use fabricated data.

## Phase 10 — Quality, Documentation, and Release Readiness

### Task 10.1 — Automated testing
- [x] Unit-test business rules and validation.
- [x] Integration-test core API routes.
- [x] Test authentication and role authorization.
- [x] Test ownership isolation.
- [x] Test checkout transactions and concurrent stock behavior.
- [x] Test payment transitions and idempotent restocking.
- [x] Add end-to-end tests for critical shopping flows where practical. — Critical API flows are covered by route-level integration tests; no browser E2E runner is configured, so browser E2E tests remain a follow-up once a runner and live test environment are available.

**Acceptance criteria**
- Critical business rules have automated coverage.
- Tests run using documented commands.
- No known critical authorization or checkout regression remains.

### Task 10.2 — API documentation
- [x] Document application REST endpoints.
- [x] Add request and response examples.
- [x] Document auth requirements and error codes.
- [x] Keep OpenAPI specification aligned with implementation.

**Acceptance criteria**
- A developer can understand and test the API without reading every route handler.

### Task 10.3 — Final quality checks
- [x] Run lint.
- [x] Run TypeScript typecheck.
- [x] Run automated tests.
- [x] Verify production build. — Build exits successfully; Next.js 16.5.3 logs `NEXT_PRERENDER_INTERRUPTED` while probing dynamic Route Handlers during prerender, then correctly emits them as dynamic routes.
- [ ] Check responsive behavior and accessibility basics.
- [x] Review environment variable documentation.
- [x] Review secrets and authorization boundaries.
- [x] Document setup, migrations, seed data, and deployment notes.

**Acceptance criteria**
- All available quality checks pass, or remaining failures are clearly documented. — Lint, typecheck, tests, and production build pass. Browser-based responsive, accessibility, and light/dark visual verification remains pending because the local development server did not stay running in this environment.
- Project setup instructions, migration, seed, storage setup/check, and deployment steps are documented in `README.md`; clean-checkout execution remains unverified.
- No secrets are committed.

---

## Definition of Done

A task can be marked complete only when:
- Its requested behavior is implemented.
- Relevant validation and error handling exist.
- Authorization and ownership rules are enforced where applicable.
- Relevant tests pass.
- Lint and type checks pass where available.
- The implementation follows `PRD.md` and `DESIGN.md`.
- The agent reports changed files, checks performed, and remaining limitations.

## Suggested Agent Prompt

Use one task at a time:

> Read `PRD.md`, `DESIGN.md`, and `TASKS.md`. Inspect the existing repository and identify the next unchecked task in order. Implement only that task. Do not start later tasks or add unrequested features. Follow the project's existing conventions and the documented architecture. Run relevant lint, type checks, and tests. Update the task checkbox only after verifying its acceptance criteria. At the end, summarize changed files, commands run, results, and any blockers. If a decision is ambiguous or a destructive change is required, stop and ask before proceeding.
