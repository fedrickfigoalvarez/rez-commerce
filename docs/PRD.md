# PRD — Fashion E-Commerce Platform

> **Status:** Draft v1.0  
> **Project type:** Single-vendor fashion e-commerce  
> **Primary language:** TypeScript  
> **Frontend & API:** Next.js App Router  
> **Styling:** Tailwind CSS

---

## 1. Product Overview

### 1.1 Product summary

Build a full-stack fashion e-commerce application where customers can browse fashion products, select product variants (such as size and color), manage a cart, place orders, complete a simulated payment, and track order progress.

The application also provides an admin dashboard for managing products, categories, inventory, customers, and orders.

This is a **single-vendor store**, not a multi-vendor marketplace. There is one store operator and two primary roles: `customer` and `admin`.

### 1.2 Product goals

- Deliver a functional end-to-end shopping experience.
- Practice building and consuming REST APIs.
- Learn authentication, authorization, relational database design, and transactional business logic.
- Keep frontend, HTTP handling, business logic, and database access separated.
- Store product images in object storage rather than inside the application repository.
- Provide API documentation and meaningful automated tests.

### 1.3 Non-goals

The first release will not include:
- Multi-vendor or seller onboarding.
- Midtrans production mode or real-money processing (Midtrans Sandbox only).
- Real courier API integration or live shipment tracking.
- Native mobile applications.
- Multi-currency support.
- Complex warehouse management or multi-location inventory.
- Production-grade tax/accounting automation.

---

## 2. Target Users and Roles

### 2.1 Guest

A visitor who has not signed in.

Can:
- View the storefront.
- Browse and search products.
- Filter and sort the catalog.
- View product details and available variants.
- Register or sign in.

Cannot:
- Place an order.
- Access private customer data.
- Access admin features.

### 2.2 Customer

A registered shopper.

Can:
- Manage their profile.
- Manage shipping addresses.
- Add products and variants to a cart.
- Manage a wishlist.
- Checkout and create orders.
- Complete the simulated payment flow.
- View their own orders and order details.
- Submit a review for an eligible purchased product.

Must never access another customer's cart, addresses, orders, or private information.

### 2.3 Admin

The store operator.

Can:
- Access the admin dashboard.
- Create, update, archive, and manage products.
- Manage categories and product images.
- Manage product variants and inventory.
- View customers.
- View and update order fulfillment statuses.
- View basic sales and order summaries.

Admin access must be enforced on the server. Hiding admin links in the UI is not authorization.

---

## 3. Scope and Priorities

### P0 — Required for the first usable release

- Authentication and role-based authorization.
- Customer and admin route protection.
- Product and category management.
- Product variants with size, color, SKU, and stock.
- Product image upload using Supabase Storage.
- Storefront catalog, search, filters, sorting, and product details.
- Customer cart.
- Shipping addresses.
- Checkout and order creation.
- Simulated payment.
- Customer order history and details.
- Admin order management.
- Input validation, consistent API errors, and core tests.

### P1 — Included if core flows are stable

- Wishlist.
- Product reviews and ratings.
- Basic dashboard sales summaries.
- Best-selling and featured product sections.

### P2 — Future enhancements

- Discount coupons and promotions.
- Midtrans production (real payments).
- Courier integration.
- Email notifications.
- Advanced analytics.
- Product recommendations.

Do not implement P1 or P2 features ahead of incomplete P0 flows unless explicitly requested.

---

## 4. Functional Requirements

### 4.1 Authentication and account

Use Better Auth for authentication.

Requirements:
- Customer registration, sign-in, and sign-out.
- Persistent session handling.
- Protected customer routes.
- Protected admin routes.
- Server-side role checks.
- Customer profile viewing and editing.
- Admin role must not be self-assignable through public registration or profile endpoints.

Security requirements:
- Use Better Auth's supported integration and database schema.
- Keep authentication secrets in environment variables.
- Never trust a role, user ID, price, or ownership value supplied by the client.
- Verify ownership for every customer-specific resource.
- Use secure cookie/session defaults supported by Better Auth.

### 4.2 Storefront and catalog

Requirements:
- Homepage with featured, latest, and selected products.
- Product listing with pagination.
- Search by product name.
- Filter by category, price range, size, and color where applicable.
- Sort by newest, price ascending, and price descending.
- Product detail page.
- Show product description, price, images, available sizes, colors, and stock availability.
- Prevent selection of unavailable variants.
- Display a clear empty state when no products match the query.

Catalog data must be fetched from the application's REST API, not hardcoded into the UI.

### 4.3 Product and category management

Admin requirements:
- Create and edit products.
- Archive or deactivate products instead of deleting products that have historical order references.
- Assign products to categories.
- Manage product descriptions, price, and publication status.
- Manage product images.
- Create and update product variants.
- Manage SKU and stock quantity per variant.
- Validate duplicate SKU values.
- Prevent invalid negative prices or stock quantities.

Suggested product fields:
- `id`
- `categoryId`
- `name`
- `slug`
- `description`
- `basePrice`
- `status` (`draft`, `active`, `archived`)
- `createdAt`
- `updatedAt`

Suggested variant fields:
- `id`
- `productId`
- `sku`
- `size`
- `colorName`
- `colorCode`
- `priceAdjustment` (optional; default zero)
- `stockQuantity`
- `isActive`
- `createdAt`
- `updatedAt`

The final price for a variant is derived from the product base price plus its price adjustment. The server is the source of truth.

### 4.4 Product images and Supabase Storage

Store image files in Supabase Storage. Store only image metadata and object keys in PostgreSQL.

Recommended upload flow:
1. Admin requests an upload URL from the API.
2. API verifies the admin session and validates file metadata.
3. API creates a unique object key and a signed upload URL (Supabase signed upload URLs are valid for 2 hours).
4. Browser uploads the file directly to Supabase Storage using the signed URL.
5. Admin confirms the upload with the API.
6. API stores the image metadata and object key in PostgreSQL.

Requirements:
- Restrict uploads to approved image MIME types.
- Enforce a configurable maximum file size.
- Generate unique object keys; never trust a user-provided storage path.
- Do not expose the Supabase secret key to the browser.
- Store object key, alt text, sort order, and associated product ID.
- Support multiple images per product and a primary image.
- Handle failed or abandoned uploads safely.
- Deleting a product image must coordinate database metadata removal and object deletion.
- Use a public bucket for product images and build image URLs from the object key with `getPublicUrl`.

The bucket must be explicitly set to public. Configure the project URL and bucket name through environment variables.

### 4.5 Cart

Requirements:
- Authenticated customer can add a product variant to their cart.
- Customer can update item quantity and remove items.
- Cart must show current product and variant information.
- Server validates variant availability and stock before accepting changes.
- Cart quantity cannot exceed available stock.
- A cart item is identified by its variant, not only by its parent product.
- Cart totals are calculated by the server or recalculated from trusted server data.

A cart is not an order. Creating or changing a cart must not reserve stock permanently.

### 4.6 Address management

Requirements:
- Customer can create, update, list, and delete their own addresses.
- Address fields should include recipient name, phone number, address line, city, province, postal code, and optional notes.
- Customer can set a default address.
- Only one address per customer may be the default at a time.
- Checkout must verify that the selected address belongs to the current customer.

### 4.7 Checkout and order creation

Requirements:
- Customer selects a shipping address.
- Customer reviews cart items, quantities, subtotal, shipping fee, and total.
- Shipping fee uses a configurable flat-rate simulation for the first release.
- Server re-fetches product and variant prices and stock during checkout.
- Client-supplied totals must never be trusted.
- Order creation and stock deduction must be handled atomically.
- If any item is unavailable, the order must not be partially created.
- Clear the relevant cart items only after successful order creation.
- Store an immutable order-item snapshot.

Order item snapshot should include:
- Product name at purchase time.
- Product/variant identifiers for reference.
- SKU.
- Selected size and color.
- Unit price at purchase time.
- Quantity.
- Line subtotal.

### 4.8 Simulated payment (Midtrans Sandbox)

No real money is processed. Use Midtrans Snap in Sandbox mode only.

Requirements:
- Create a payment record with status `pending` when an order is created.
- The server creates the Snap token using server-calculated totals.
- Show result screens for success, pending, and failed payments.
- Only a server-side webhook with a verified `signature_key` (Signature Secret Key) may change payment status. Browser callbacks are never trusted.
- Success changes status to `paid`; deny, cancel, or expire changes it to `failed`.
- Handle repeated or out-of-order notifications idempotently.
- Payment actions must be authorized and tied to the current customer's order.
- Label the UI clearly as a demo.
- A paid order has a printable receipt page (browser "Save as PDF"), marked "DEMO - not proof of payment".

Cash on delivery is out of scope. Keys stay in environment variables; never use production keys.

### 4.9 Order lifecycle

Keep payment status and order fulfillment status separate.

Suggested payment statuses:
- `pending`
- `paid`
- `failed`
- `refunded` (future-ready; no refund workflow required in v1)

Suggested order statuses:
- `pending`
- `processing`
- `shipped`
- `delivered`
- `cancelled`

Suggested rules:
- A newly created order is `pending`.
- A successful simulated payment moves an eligible order to `processing`.
- Admin can move an eligible order to `shipped`.
- Admin can mark a shipped order as `delivered`.
- Failed payment may lead to cancellation according to the defined payment flow.
- Invalid status transitions must be rejected.
- Customer can only view their own orders.
- Admin can view and manage all orders.

Stock policy:
- Deduct stock atomically when an order is successfully created.
- If payment fails, release the deducted stock through a guarded cancellation/restock operation.
- Ensure restocking cannot happen more than once for the same order.
- Document this policy and cover it with tests.

### 4.10 Wishlist — P1

Requirements:
- Customer can add or remove products from a wishlist.
- Customer can view their wishlist.
- Prevent duplicate wishlist entries.
- Wishlist is private to its owner.

### 4.11 Reviews — P1

Requirements:
- Customer can submit a rating and written review for a product they have purchased.
- Define eligibility based on a delivered order.
- Rating range is 1–5.
- Validate review length and input.
- Prevent duplicate reviews for the same eligible purchase/product according to the chosen policy.
- Admin may moderate or hide inappropriate reviews.

### 4.12 Admin dashboard and reports

Requirements:
- Summary of order count, revenue from paid orders, and product count.
- Recent orders list.
- Low-stock product/variant list.
- Basic sales summary over a selected period.
- Product and order management tables with pagination and useful filters.
- Dashboard metrics must be calculated from database records, not hardcoded.

Reports are informational and are not a full accounting system.

---

## 5. REST API Requirements

### 5.1 API conventions

Base path: `/api/v1`

Use Next.js Route Handlers as the HTTP interface.

Conventions:
- Use plural resource names.
- Use appropriate HTTP methods.
- Validate path parameters, query parameters, and request bodies.
- Return appropriate HTTP status codes.
- Use pagination for collection endpoints.
- Use consistent error response structures.
- Never expose stack traces, SQL errors, secrets, or internal implementation details.
- Enforce authentication, authorization, and ownership at the server boundary.

Suggested success response:

```json
{
  "success": true,
  "data": {},
  "meta": {}
}
```

Suggested error response:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The request is invalid.",
    "details": []
  }
}
```

The response envelope is standardized in `API.md` and implemented in `src/lib/api/responses.ts`.

### 5.2 Initial endpoint inventory

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/api/v1/products` | Public | List/search/filter products |
| GET | `/api/v1/products/:id` | Public | Product details |
| POST | `/api/v1/products` | Admin | Create product |
| PATCH | `/api/v1/products/:id` | Admin | Update product |
| DELETE | `/api/v1/products/:id` | Admin | Archive product |
| GET | `/api/v1/categories` | Public | List categories |
| POST | `/api/v1/categories` | Admin | Create category |
| PATCH | `/api/v1/categories/:id` | Admin | Update category |
| GET | `/api/v1/cart` | Customer | Get current cart |
| POST | `/api/v1/cart/items` | Customer | Add cart item |
| PATCH | `/api/v1/cart/items/:id` | Customer | Update quantity |
| DELETE | `/api/v1/cart/items/:id` | Customer | Remove item |
| GET | `/api/v1/addresses` | Customer | List own addresses |
| POST | `/api/v1/addresses` | Customer | Create address |
| PATCH | `/api/v1/addresses/:id` | Customer | Update own address |
| DELETE | `/api/v1/addresses/:id` | Customer | Delete own address |
| POST | `/api/v1/orders` | Customer | Create order from cart |
| GET | `/api/v1/orders` | Customer | List own orders |
| GET | `/api/v1/orders/:id` | Owner/Admin | Get order details |
| POST | `/api/v1/orders/:id/payments` | Owner | Create Midtrans Snap token |
| POST | `/api/v1/payments/midtrans/notification` | Midtrans (signature) | Payment webhook |
| GET | `/api/v1/admin/orders` | Admin | List all orders |
| PATCH | `/api/v1/admin/orders/:id/status` | Admin | Update fulfillment status |
| POST | `/api/v1/admin/uploads/presign` | Admin | Create Supabase Storage signed upload URL |
| POST | `/api/v1/admin/uploads/confirm` | Admin | Confirm uploaded image |
| GET | `/api/v1/admin/dashboard` | Admin | Dashboard summary |

Current implemented endpoint contracts, including admin product and category operations, variants, product images, and uploads, are documented in `API.md` alongside still-planned endpoints.

Better Auth manages its own authentication endpoints. Do not duplicate Better Auth authentication routes under the application resource API without a specific reason.

### 5.3 API documentation

Provide an OpenAPI specification or equivalent machine-readable API documentation for application endpoints.

Documentation should include:
- Method and path.
- Authentication requirements.
- Request parameters and body schemas.
- Success responses.
- Error responses.
- Example requests and responses.

---

## 6. Data Model — Initial Entity Inventory

The following is a planning inventory, not a final migration schema.

### Authentication
- Better Auth user, session, account, and verification-related tables as required by the installed Better Auth version.
- Extend the user model with an application role using the supported Better Auth schema extension mechanism.

### Store
- `categories`
- `products`
- `product_variants`
- `product_images`

### Customer
- `addresses`
- `carts`
- `cart_items`
- `wishlists`
- `wishlist_items`

### Transaction
- `orders`
- `order_items`
- `payments`

### Engagement
- `reviews`

Use UUIDs or another consistent identifier strategy. Add foreign keys, unique constraints, indexes, timestamps, and appropriate delete behavior. Use integer/decimal-safe database types for monetary values; do not use JavaScript floating-point arithmetic for money.

---

## 7. Non-Functional Requirements

### Security
- Server-side authentication and role authorization.
- Ownership checks for customer resources.
- Zod validation at API boundaries.
- Safe handling of secrets through environment variables.
- No privileged database credentials or Supabase secret keys in client bundles.
- Rate limiting for sensitive endpoints where appropriate.
- Secure upload validation.
- Protection against mass assignment.
- Safe error messages.
- Use database transactions for order creation, stock changes, and other multi-step critical operations.

### Performance
- Paginate product, order, and admin lists.
- Select only required database columns.
- Avoid N+1 query patterns.
- Optimize and appropriately size product images.
- Use image delivery through the public Supabase Storage URL.
- Add indexes for frequently filtered and joined fields.

### Reliability
- Consistent error handling.
- Idempotency or duplicate-submission protection for critical checkout/payment actions.
- Transactional stock operations.
- Tests for invalid state transitions and authorization failures.

### Maintainability
- TypeScript strict mode.
- Separation of route handlers, validation, business logic, and data access.
- Clear naming and small, focused functions.
- Follow the existing project structure and conventions.
- Avoid unnecessary dependencies and abstractions.

### Accessibility and responsive behavior
- Semantic HTML.
- Keyboard-accessible navigation and controls.
- Visible focus states.
- Form labels and useful validation messages.
- Responsive layouts for mobile, tablet, and desktop.

---

## 8. Recommended Technical Architecture

### Stack

| Layer | Technology |
|---|---|
| Application | Next.js App Router |
| Language | TypeScript |
| Styling | Tailwind CSS |
| Authentication | Better Auth |
| Database | Supabase PostgreSQL |
| ORM | Prisma ORM |
| Validation | Zod |
| Object storage | Supabase Storage |
| API | Next.js Route Handlers |
| API documentation | OpenAPI |
| Testing | Vitest and an appropriate integration/e2e test tool |

Confirm current package compatibility and official setup instructions before installing or configuring libraries.

### Backend responsibility boundaries

- **Route handlers:** HTTP parsing, authentication context, validation invocation, status codes, and response serialization.
- **Schemas:** Request and response validation.
- **Services:** Business rules and orchestration.
- **Repositories:** Database queries and persistence.
- **Lib:** Shared infrastructure such as database, auth, and storage clients.
- **Types:** Shared application types where they provide value.

Do not create layers that only forward arguments without adding responsibility. Keep the architecture simple and consistent.

### Suggested source layout

```text
src/
├── app/
│   ├── (store)/
│   ├── (auth)/
│   ├── admin/
│   └── api/
│       └── v1/
├── components/
│   ├── ui/
│   ├── storefront/
│   └── admin/
├── features/
│   ├── products/
│   ├── cart/
│   ├── orders/
│   └── ...
├── lib/
│   ├── auth/
│   ├── db/
│   ├── storage/
│   └── utils/
├── schemas/
├── services/
├── repositories/
└── types/
```

This is a starting point. Adapt it to the installed Next.js conventions and avoid empty folders or premature abstractions.

---

## 9. Environment Configuration

Create `.env.example` with placeholder values only.

Expected variables may include:

```env
DATABASE_URL=
BETTER_AUTH_SECRET=
BETTER_AUTH_URL=

SUPABASE_URL=
SUPABASE_SECRET_KEY=
SUPABASE_STORAGE_BUCKET=
SIMULATED_SHIPPING_FEE=
MIDTRANS_SERVER_KEY=
MIDTRANS_SIGNATURE_SECRET_KEY=
NEXT_PUBLIC_MIDTRANS_CLIENT_KEY=

APP_URL=
```

Use the exact environment variable names required by the selected SDK/configuration. Never commit real `.env` files or credentials.

---

## 10. Acceptance Criteria for First Release

The first release is considered functionally complete when:

1. A visitor can browse active products and product details.
2. A customer can register, sign in, and sign out.
3. A customer cannot access another customer's private resources.
4. An admin can create and manage categories, products, variants, and images.
5. Product images upload to Supabase Storage and are displayed through their public URL.
6. A customer can add an available variant to their cart and update/remove it.
7. A customer can manage addresses.
8. Checkout recalculates prices and validates stock on the server.
9. Order creation and stock deduction are atomic.
10. A customer can complete a successful or failed simulated payment.
11. Payment and fulfillment statuses remain separate.
12. A customer can view only their own orders.
13. An admin can view and update all eligible orders.
14. Core authorization, validation, checkout, stock, and payment rules have automated tests.
15. API documentation and setup instructions are available.
16. Lint, type checks, and relevant tests pass.

---

## 11. Confirmed Defaults and Assumptions

The following defaults are confirmed for the current implementation:
- Store identity is multi-category fashion, with an initial focus on casual clothing and accessories.
- Currency is Indonesian Rupiah (IDR).
- Shipping uses a configurable flat-rate simulation.
- Product variants use size and color attributes.
- Product image delivery uses a public Supabase Storage bucket.
- Prisma ORM is the database access layer.
- Payment is simulation only, through Midtrans Sandbox.
- No real courier or production payment provider is connected.

Do not silently expand scope. Ask before adding a major dependency, feature, or external service.
