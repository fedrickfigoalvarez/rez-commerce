# API Conventions

> **Status:** Defined in Task 2.1; endpoint contracts and OpenAPI specification maintained in Task 10.2
> **Companion documents:** `PRD.md`, `DESIGN.md`, `TASKS.md`
> **Machine-readable specification:** `docs/openapi.json` (OpenAPI 3.1)
> **Applies to:** Application REST endpoints served by Next.js Route Handlers.
> **Does not apply to:** Better Auth endpoints under `/api/auth/*`, which follow Better Auth's own contract.

---

## 1. Scope and Base Path

- All application REST endpoints live under `/api/v1`.
- Use Next.js App Router Route Handlers as the HTTP interface.
- Keep Better Auth authentication endpoints separate. Do not duplicate them under `/api/v1`.
- Use JSON only. Requests and responses use `application/json; charset=utf-8`.
- No trailing slashes.
- Endpoints are same-origin unless a documented integration requires otherwise. Do not add permissive CORS headers by default.

## 2. Resource Naming

- Use plural, lowercase resource names: `/products`, `/categories`, `/orders`, `/addresses`.
- Use kebab-case for multi-word segments: `/product-images`, `/low-stock`.
- Nest at most one level. Put the parent resource first: `/orders/:id/payments`.
- Use sub-resource actions only for operations that are not plain CRUD: `/orders/:id/payments`.
- Put admin-only resources under `/api/v1/admin/*`, for example `/admin/orders` and `/admin/dashboard`.
- Treat identifiers as opaque strings. Clients must not assume a specific ID format.
- Do not use verbs for CRUD operations. Use HTTP methods instead.

## 3. HTTP Methods and Status Codes

| Method | Use |
|---|---|
| `GET` | Read a resource or collection. Must not change server state. |
| `POST` | Create a resource or run a non-idempotent action. |
| `PATCH` | Partially update a resource. Omitted fields remain unchanged. |
| `DELETE` | Delete or archive a resource. |
| `PUT` | Avoid unless a full replacement is explicitly required. |

Use these status codes:

| Status | Meaning |
|---|---|
| `200 OK` | Successful read or update. |
| `201 Created` | Resource created. Return the created resource in `data`. |
| `204 No Content` | Successful delete or action with no response body. No envelope is sent. |
| `400 Bad Request` | Invalid path, query, or body input. |
| `401 Unauthorized` | No valid session for a protected endpoint. |
| `403 Forbidden` | Authenticated, but the role is not allowed. |
| `404 Not Found` | Resource does not exist or is not visible to the caller. |
| `405 Method Not Allowed` | Unsupported method for the route. |
| `409 Conflict` | Valid input conflicts with current state, for example duplicate data or insufficient stock. |
| `413 Payload Too Large` | Upload or body exceeds the allowed size. |
| `415 Unsupported Media Type` | Body is not JSON where JSON is required. |
| `429 Too Many Requests` | Rate limit exceeded. |
| `500 Internal Server Error` | Unexpected server failure. |
| `503 Service Unavailable` | A required dependency, such as storage, is temporarily unavailable. |

Collection endpoints use pagination. `GET` and `PATCH` are idempotent; `DELETE` is idempotent from the caller's perspective. `POST` is not idempotent unless the endpoint documents duplicate-submission protection.

## 4. Authentication and Authorization

- Authentication uses the Better Auth session cookie. Do not introduce a second token mechanism for application endpoints.
- Route Handlers read the session from request headers with the existing auth helpers.
- Use the server-side guards in `src/lib/auth/guards.ts`:
  - `requireRequestUser(request)` for endpoints that require a signed-in user.
  - `requireRequestAdmin(request)` for endpoints that require the `admin` role.
- Map guard errors to HTTP responses:
  - `AuthGuardError` with code `UNAUTHENTICATED` → `401 UNAUTHENTICATED`.
  - `AuthGuardError` with code `FORBIDDEN` → `403 FORBIDDEN`.
- Enforce authorization on the server for every protected endpoint. UI visibility is not authorization.
- Enforce ownership in server-side business logic, not in the client:
  - Customer resources are readable and mutable only by their owner.
  - Admin access to a customer resource must be explicit in the endpoint contract.
- For private resources, return `404 NOT_FOUND` when the resource is missing **or** not owned by the caller. This avoids leaking the existence of other customers' data.
- Never trust client-supplied user IDs, roles, ownership IDs, prices, totals, stock values, or payment states.
- Do not expose privileged credentials or session tokens in responses or logs.
- Authenticated responses must not be publicly cached. Send `Cache-Control: private, no-store` unless an endpoint documents a safe alternative.

### Access levels used in documentation

| Level | Meaning |
|---|---|
| Public | No session required. |
| Customer | Valid session required. Owner-only unless documented otherwise. |
| Admin | Valid session with `admin` role required. |
| Owner/Admin | Valid session; owner of the resource or an admin. |
| Signature | No session. The provider's notification signature is verified on the server. |

## 5. Requests

- Validate path parameters, query parameters, and request bodies with Zod at the route boundary.
- Parse input into typed values before calling business logic. Do not pass raw `request` objects into services.
- Strip unknown body fields. Never apply unknown or client-supplied privileged fields such as `role`, `userId`, `price`, or `status` unless the endpoint explicitly allows them.
- Query parameters are strings on the wire. Coerce and validate numbers and booleans explicitly:
  - Integers: decimal digits only.
  - Booleans: `true` or `false`.
  - Arrays: repeat the parameter (`?size=M&size=L`) or use a documented comma-separated format.
- Ignore unknown query parameters for forward compatibility. Validate every documented parameter strictly.
- For `PATCH`:
  - An omitted field means "leave unchanged".
  - `null` means "clear this nullable field".
  - Do not send both an omitted and a null value for the same field.
- Dates and timestamps are ISO 8601 strings in UTC, for example `2026-12-21T10:15:30.000Z`.
- Monetary values are integers in the smallest currency unit. This project uses IDR, which has no fractional unit, so amounts are whole rupiah integers. Never use floating-point values for money.
- Responses use `camelCase` field names that match the TypeScript contract. Do not return raw database models, internal column names, or Prisma errors.
- Reject request bodies that are not JSON with `415 UNSUPPORTED_MEDIA_TYPE`.

## 6. Pagination, Filtering, Sorting, and Search

Collection endpoints use page-based pagination.

| Parameter | Type | Default | Rules |
|---|---|---|---|
| `page` | integer | `1` | Minimum `1`. |
| `limit` | integer | `20` | Minimum `1`, maximum `100`. |

Pagination metadata:

```json
{
  "success": true,
  "data": [],
  "meta": {
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 42,
      "totalPages": 3
    }
  }
}
```

- `total` is the number of matching records before pagination.
- `totalPages` is `ceil(total / limit)`.
- A page beyond the last page returns an empty `data` array, not `404`.
- Filtering uses named query parameters documented per endpoint, for example `category`, `minPrice`, `maxPrice`, `size`, `color`.
- Sorting uses `sortBy` and `order`:
  - `sortBy` must be a whitelisted field for that endpoint.
  - `order` is `asc` or `desc`; default is documented per endpoint.
- Search uses `q`. Trim and length-limit the value.
- Invalid values for any documented parameter return `400 VALIDATION_ERROR`.
- Filters, sorting, and pagination must compose correctly.

## 7. Success Responses

Single resource:

```json
{
  "success": true,
  "data": {
    "id": "0f1c2f0a-7f5f-4f2a-9f5b-1b2c3d4e5f60",
    "name": "Linen Shirt"
  }
}
```

Collection:

```json
{
  "success": true,
  "data": [
    {
      "id": "0f1c2f0a-7f5f-4f2a-9f5b-1b2c3d4e5f60",
      "name": "Linen Shirt"
    }
  ],
  "meta": {
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 1,
      "totalPages": 1
    }
  }
}
```

Rules:

- `success` is always `true` for a successful response.
- `data` is present on every response with a body. It may be an object, an array, or `null`.
- `meta` is optional. Use it only for metadata such as pagination or summaries.
- `201 Created` returns the created resource in `data`.
- `204 No Content` sends no body and no envelope.

## 8. Error Responses

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The request is invalid.",
    "details": [
      {
        "field": "query.limit",
        "message": "Limit must be between 1 and 100."
      }
    ]
  }
}
```

Rules:

- `success` is always `false` for an error response.
- `code` is a stable, machine-readable string. Clients may branch on it.
- `message` is safe to show to a user. It must not contain stack traces, SQL, Prisma details, file paths, secrets, or internal identifiers.
- `details` is optional. Include it for validation errors and other cases where field-level feedback helps.
- `details[].field` uses dot and bracket notation for the input location, for example `body.email` or `body.items[0].quantity`.
- Do not return raw Zod issues, Prisma error objects, or database error messages.

### Baseline error codes

| Code | HTTP status | Meaning |
|---|---|---|
| `VALIDATION_ERROR` | `400` | Path, query, or body input failed validation. |
| `UNAUTHENTICATED` | `401` | Session is missing or invalid. |
| `FORBIDDEN` | `403` | Caller lacks the required role or permission. |
| `NOT_FOUND` | `404` | Resource is missing or not visible to the caller. |
| `METHOD_NOT_ALLOWED` | `405` | Method is not supported by the route. |
| `CONFLICT` | `409` | Request conflicts with current state. |
| `INVALID_STATUS_TRANSITION` | `409` | Requested workflow status transition is not allowed. |
| `PAYLOAD_TOO_LARGE` | `413` | Body or upload exceeds the allowed size. |
| `UNSUPPORTED_MEDIA_TYPE` | `415` | Request body is not JSON. |
| `RATE_LIMITED` | `429` | Rate limit exceeded. |
| `INTERNAL_ERROR` | `500` | Unexpected server failure. |
| `SERVICE_UNAVAILABLE` | `503` | Required dependency is temporarily unavailable. |

Endpoint documentation may define additional stable domain codes for conflicts, for example `INSUFFICIENT_STOCK` or `INVALID_STATUS_TRANSITION`. Domain codes always use the same error envelope and must be documented with their endpoint.

### Validation errors

- Validate all untrusted input at the route boundary.
- Convert Zod issues into `details` entries with a safe message and a field path.
- Return `400 VALIDATION_ERROR` for malformed input, even when the request is authenticated.
- Authorization checks happen before resource mutation, not after.

### Unexpected errors

- Catch unexpected errors in the route handler.
- Log them server-side with enough context to debug, without secrets, passwords, tokens, or full request bodies.
- Return `500 INTERNAL_ERROR` with a generic message such as `"Something went wrong. Please try again."`
- Never return stack traces, SQL fragments, Prisma error codes, or dependency responses to the client.

## 9. Versioning and Compatibility

- `/api/v1` is the current version.
- Additive changes, such as new optional fields or new endpoints, do not require a version bump.
- Breaking changes require a new version path such as `/api/v2` or an explicit migration plan.
- Do not silently change response field meanings, remove fields, or change error codes in `v1`.
- Document deprecated endpoints and fields before removal.

## 10. Implementation Layers

Keep responsibilities separated:

1. **Route Handler** — parse the request, establish auth context, call application logic, map the result or error to an HTTP response.
2. **Validation** — Zod schemas for path, query, and body input at the system boundary.
3. **Service** — business rules, authorization and ownership checks, and state transitions.
4. **Repository / data access** — database queries and persistence.
5. **Shared API utilities** — response envelopes, error mapping, pagination schemas, and guards.

Route Handlers must not contain business rules or database queries beyond what is needed to establish the request context.

## 11. First Endpoint Checklist

Before the first application endpoint is merged:

- [x] The route lives under `/api/v1`.
- [x] Input is validated with Zod.
- [x] The response uses the success envelope.
- [x] Errors use the error envelope and a documented code.
- [x] Authentication and authorization are enforced on the server.
- [x] Ownership is checked for private resources.
- [x] Collection endpoints support pagination metadata.
- [x] Unexpected errors are logged server-side and return `INTERNAL_ERROR`.
- [x] The endpoint contract is documented in the API documentation.

## 12. Documentation Maintenance

- Keep this document aligned with implemented behavior.
- Update the contract documentation and `docs/openapi.json` together when an endpoint's request or response shape changes.
- Every OpenAPI operation must include its access level, authentication requirement, request body when applicable, success response, error responses, and request/response examples.
- `docs/openapi.json` is the machine-readable OpenAPI 3.1 specification for all application endpoints under `/api/v1` and must follow these conventions. Import it into an OpenAPI viewer, API client, or test tool to exercise the API without inspecting route handlers.
- Automated tests verify that OpenAPI paths, HTTP methods, access metadata, examples, and component references stay aligned with the implemented Route Handlers.
- If a convention must change, update this document first and note the affected endpoints.

## 13. Endpoint Contracts

### Catalog model behavior

- Product `status` is `draft`, `active`, or `archived`. New products default to `draft`.
- Only `active` products are visible through public catalog endpoints. `archived` products stay in the database for historical references and are not returned publicly.
- Product `basePrice` and variant `priceAdjustment` are whole-rupiah integers and must be non-negative. A variant's final price is `basePrice + priceAdjustment`.
- Variant `stockQuantity` is stored per variant and must be non-negative. It defaults to `0`.
- Variant `isActive` defaults to `true`. An inactive variant is unavailable for selection even when its parent product is active.
- Product `slug` and variant `sku` are globally unique.
- Products reference a category with `ON DELETE RESTRICT`; variants reference a product with `ON DELETE RESTRICT`. Products are archived instead of deleted.

### Products

| Method | Path | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/products` | Public | List active products |
| `GET` | `/api/v1/products/best-selling` | Public | List active best-selling products |
| `GET` | `/api/v1/products/:id` | Public | Get an active product by id or slug |
| `POST` | `/api/v1/products` | Admin | Create a product |
| `PATCH` | `/api/v1/products/:id` | Admin | Update a product |
| `DELETE` | `/api/v1/products/:id` | Admin | Archive a product |
| `GET` | `/api/v1/admin/products` | Admin | List products in any status |
| `GET` | `/api/v1/admin/products/:id` | Admin | Get any product by id |

#### Product resource

List items:

```json
{
  "id": "6b6b0f9e-7d55-4a3f-9e2a-2f2b4c8d9e10",
  "categoryId": "0f1c2f0a-7f5f-4f2a-9f5b-1b2c3d4e5f60",
  "category": {
    "id": "0f1c2f0a-7f5f-4f2a-9f5b-1b2c3d4e5f60",
    "name": "Shirts",
    "slug": "shirts"
  },
  "name": "Linen Shirt",
  "slug": "linen-shirt",
  "description": "Breathable shirt.",
  "basePrice": 249000,
  "status": "active",
  "averageRating": 4.5,
  "reviewCount": 2,
  "primaryImage": null,
  "createdAt": "2026-12-21T10:15:30.000Z",
  "updatedAt": "2026-12-21T10:15:30.000Z"
}
```

List items include `primaryImage`, which is the product's primary image DTO (the same shape as items in `images`) or `null` when the product has no images.

`averageRating` and `reviewCount` are derived from persisted reviews with status `published`. `averageRating` is the mean rating rounded to two decimal places or `null` when no published reviews exist; `reviewCount` is `0` in that case. Hidden reviews are excluded from both fields.

Detail responses add `variants` and `images` and include the same rating summary fields. `primaryImage` mirrors the product's primary image in `images`. Each variant includes `finalPrice`, calculated by the server as `basePrice + priceAdjustment`.

```json
{
  "variants": [
    {
      "id": "6d60e6d0-8e14-4c20-a2e3-d4f5a6b7c8d9",
      "productId": "6b6b0f9e-7d55-4a3f-9e2a-2f2b4c8d9e10",
      "sku": "LINEN-M-SAND",
      "size": "M",
      "colorName": "Sand",
      "colorCode": "#D8C3A5",
      "priceAdjustment": 10000,
      "finalPrice": 259000,
      "stockQuantity": 12,
      "isActive": true,
      "createdAt": "2026-12-21T10:15:30.000Z",
      "updatedAt": "2026-12-21T10:15:30.000Z"
    }
  ],
  "images": [
    {
      "id": "8f2a1b3c-4d5e-4f6a-8b9c-0d1e2f3a4b5c",
      "productId": "6b6b0f9e-7d55-4a3f-9e2a-2f2b4c8d9e10",
      "objectKey": "products/0f1c2f0a-7f5f-4f2a-9f5b-1b2c3d4e5f60.webp",
      "publicUrl": "https://example.supabase.co/storage/v1/object/public/product-images/products/0f1c2f0a-7f5f-4f2a-9f5b-1b2c3d4e5f60.webp",
      "altText": "Linen shirt front",
      "mimeType": "image/webp",
      "sizeBytes": 12345,
      "sortOrder": 0,
      "isPrimary": true,
      "createdAt": "2026-12-21T10:15:30.000Z",
      "updatedAt": "2026-12-21T10:15:30.000Z"
    }
  ]
}
```

- Public detail responses include only active variants. Admin create/update responses include all variants.
- `images` is ordered by `sortOrder` ascending, then creation order. Images store only metadata and the Storage object key in PostgreSQL; `publicUrl` is built with Supabase Storage `getPublicUrl`.

#### `GET /api/v1/admin/products`

- Access: Admin. Returns products in any status (`draft`, `active`, `archived`), sorted by newest first by default.
- Query:
  - `page` (default `1`), `limit` (default `20`, max `100`).
  - `q`: case-insensitive product name search, maximum 100 characters.
  - `category`: exact category slug.
  - `status`: optional `draft`, `active`, or `archived` filter.
  - `sortBy`: `createdAt`, `basePrice`, or `name`; default `createdAt`.
  - `order`: `asc` or `desc`; default `desc`.
- Returns product summary items using the standard collection envelope.
- Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `403 FORBIDDEN`.

#### `GET /api/v1/admin/products/:id`

- Access: Admin. `:id` is the product id.
- Returns the product detail in `data`, including all variants regardless of active status.
- Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

#### `GET /api/v1/products`

- Access: Public. Returns only `active` products.
- Query:
  - `page` (default `1`), `limit` (default `20`, max `100`).
  - `q`: case-insensitive product name search, maximum 100 characters.
  - `category`: exact category slug.
  - `minPrice`, `maxPrice`: non-negative integer base-price bounds; `minPrice` must not exceed `maxPrice`.
  - `size`, `color`: match products with at least one active variant with that size or color name (case-insensitive). When both are provided, the same active variant must match both.
  - `sortBy`: `createdAt`, `basePrice`, or `name`; default `createdAt`.
  - `order`: `asc` or `desc`; default `desc`.
- Filters, sorting, and pagination compose together.
- Errors: `400 VALIDATION_ERROR`.

#### `GET /api/v1/products/best-selling`

- Access: Public. Returns active products ranked by total quantity sold in paid orders (`order_items` where the order payment status is `paid`), highest quantity first, then product id ascending.
- Query: `page` (default `1`), `limit` (default `20`, max `100`).
- Returns product summary items using the standard collection envelope. Products with no paid sales are excluded; an empty collection is returned when there are no paid sales.
- Errors: `400 VALIDATION_ERROR`.

#### `GET /api/v1/products/:id`

- Access: Public. `:id` may be a product id or slug.
- Returns `404 NOT_FOUND` for missing, draft, or archived products.
- Errors: `400 VALIDATION_ERROR`, `404 NOT_FOUND`.

#### `POST /api/v1/products`

- Access: Admin.
- Request body:

```json
{
  "categoryId": "0f1c2f0a-7f5f-4f2a-9f5b-1b2c3d4e5f60",
  "name": "Linen Shirt",
  "slug": "linen-shirt",
  "description": "Breathable shirt.",
  "basePrice": 249000,
  "status": "draft"
}
```

- `categoryId` is required and must reference an existing category.
- `name` is required, trimmed, 1–150 characters.
- `slug` is required, trimmed, 1–120 characters, and must match `^[a-z0-9]+(?:-[a-z0-9]+)*$`.
- `description` is optional or `null`, trimmed, maximum 5000 characters.
- `basePrice` is required, a non-negative integer up to `2147483647`.
- `status` is optional and one of `draft`, `active`, `archived`; default `draft`.
- Unknown fields are stripped.
- Success: `201 Created` with the product detail in `data`.
- Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND` when the category is missing, `409 CONFLICT` when the slug already exists.

#### `PATCH /api/v1/products/:id`

- Access: Admin. `:id` is the product id.
- Request body: any non-empty subset of `categoryId`, `name`, `slug`, `description`, `basePrice`, `status`.
- Send `null` for `description` to clear it. Omitted fields remain unchanged.
- Unknown fields are stripped. A body with no known fields returns `400 VALIDATION_ERROR`.
- Success: `200 OK` with the updated product detail in `data`.
- Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 CONFLICT` when the new slug already exists.

#### `DELETE /api/v1/products/:id`

- Access: Admin.
- Archives the product by setting `status` to `archived`.
- Repeated archive requests succeed for an existing product.
- Success: `204 No Content`.
- Errors: `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

### Variants

| Method | Path | Access | Purpose |
|---|---|---|---|
| `POST` | `/api/v1/products/:id/variants` | Admin | Create a variant for a product |
| `PATCH` | `/api/v1/variants/:id` | Admin | Update a variant |
| `DELETE` | `/api/v1/variants/:id` | Admin | Archive (deactivate) a variant |

Variant responses use the same variant shape as product detail responses, including the server-calculated `finalPrice`.

#### `POST /api/v1/products/:id/variants`

- Access: Admin.
- Request body:

```json
{
  "sku": "LINEN-M-SAND",
  "size": "M",
  "colorName": "Sand",
  "colorCode": "#D8C3A5",
  "priceAdjustment": 10000,
  "stockQuantity": 12,
  "isActive": true
}
```

- `sku` is required, trimmed, 1–100 characters, and globally unique.
- `size` and `colorName` are required, trimmed, 1–50 characters.
- `colorCode` is optional or `null`, trimmed, and must match `^#[0-9a-fA-F]{6}$`.
- `priceAdjustment` and `stockQuantity` are optional non-negative integers; both default to `0`.
- `isActive` is optional and defaults to `true`.
- Unknown fields are stripped.
- Success: `201 Created` with the variant in `data`.
- Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND` when the product is missing, `409 CONFLICT` when the SKU already exists.

#### `PATCH /api/v1/variants/:id`

- Access: Admin.
- Request body: any non-empty subset of `sku`, `size`, `colorName`, `colorCode`, `priceAdjustment`, `stockQuantity`, `isActive`.
- Send `null` for `colorCode` to clear it. Omitted fields remain unchanged.
- Unknown fields are stripped. A body with no known fields returns `400 VALIDATION_ERROR`.
- Success: `200 OK` with the updated variant in `data`.
- Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 CONFLICT` when the new SKU already exists.

#### `DELETE /api/v1/variants/:id`

- Access: Admin.
- Archives the variant by setting `isActive` to `false`. Repeated archive requests succeed for an existing variant.
- Success: `204 No Content`.
- Errors: `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

### Product Images and Uploads

| Method | Path | Access | Purpose |
|---|---|---|---|
| `POST` | `/api/v1/admin/uploads/presign` | Admin | Create a signed Supabase Storage upload URL |
| `POST` | `/api/v1/admin/uploads/confirm` | Admin | Verify the uploaded object and save image metadata |
| `PATCH` | `/api/v1/admin/product-images/:id` | Admin | Update alt text, sort order, or primary selection |
| `DELETE` | `/api/v1/admin/product-images/:id` | Admin | Remove the Storage object and image metadata |

Upload rules:

- Allowed MIME types are `image/jpeg`, `image/png`, `image/webp`, and `image/avif`.
- Maximum file size is `5242880` bytes (5 MB).
- Object keys are generated by the server as `products/<uuid>.<extension>`. Client-provided storage paths are rejected.
- The browser uploads the file directly to Supabase Storage using the returned signed upload URL, then confirms the upload with the API.
- Confirmation verifies the stored object's actual MIME type and size before writing to PostgreSQL. Failed or missing uploads do not create image records.
- `storage:cleanup` removes generated product-image objects that were never confirmed after a grace period.

#### `POST /api/v1/admin/uploads/presign`

- Access: Admin.
- Request body:

```json
{
  "productId": "6b6b0f9e-7d55-4a3f-9e2a-2f2b4c8d9e10",
  "mimeType": "image/webp",
  "sizeBytes": 12345
}
```

- `productId` must reference an existing product.
- `mimeType` must be an allowed image MIME type.
- `sizeBytes` must be a positive integer within the maximum file size.
- Success: `200 OK` with `{ objectKey, uploadUrl, token, expiresAt }` in `data`. The signed upload URL is valid for 2 hours.
- Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `503 SERVICE_UNAVAILABLE` when Storage is unavailable.

#### `POST /api/v1/admin/uploads/confirm`

- Access: Admin.
- Request body:

```json
{
  "productId": "6b6b0f9e-7d55-4a3f-9e2a-2f2b4c8d9e10",
  "objectKey": "products/0f1c2f0a-7f5f-4f2a-9f5b-1b2c3d4e5f60.webp",
  "altText": "Linen shirt front",
  "sortOrder": 0,
  "isPrimary": true
}
```

- `objectKey` must be a server-generated product image key.
- `altText` is optional or `null`, trimmed, maximum 200 characters.
- `sortOrder` is optional and defaults to the next position after existing product images.
- `isPrimary` is optional and defaults to `false`. The first image for a product automatically becomes primary; setting `isPrimary` to `true` clears the previous primary image.
- Success: `201 Created` with the image resource in `data`.
- Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND` when the product or uploaded object is missing, `409 CONFLICT` when the object was already confirmed, `413 PAYLOAD_TOO_LARGE`, `415 UNSUPPORTED_MEDIA_TYPE`, `503 SERVICE_UNAVAILABLE`.

#### `PATCH /api/v1/admin/product-images/:id`

- Access: Admin.
- Request body: any non-empty subset of `altText`, `sortOrder`, `isPrimary`.
- Send `null` for `altText` to clear it. Omitted fields remain unchanged.
- Unknown fields are stripped. A body with no known fields returns `400 VALIDATION_ERROR`.
- Success: `200 OK` with the updated image resource in `data`.
- Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

#### `DELETE /api/v1/admin/product-images/:id`

- Access: Admin.
- Deletes the Storage object first, then removes the database metadata. If Storage deletion fails, metadata is kept so the request can be retried.
- Deleting the primary image promotes the next image by sort order when one exists.
- Success: `204 No Content`.
- Errors: `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `503 SERVICE_UNAVAILABLE`.

### Categories

| Method | Path | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/categories` | Public | List active categories |
| `GET` | `/api/v1/admin/categories` | Admin | List categories in any status |
| `POST` | `/api/v1/categories` | Admin | Create a category |
| `PATCH` | `/api/v1/categories/:id` | Admin | Update a category |
| `DELETE` | `/api/v1/categories/:id` | Admin | Archive a category |

#### Category resource

```json
{
  "id": "0f1c2f0a-7f5f-4f2a-9f5b-1b2c3d4e5f60",
  "name": "Outerwear",
  "slug": "outerwear",
  "description": "Jackets and coats.",
  "isActive": true,
  "createdAt": "2026-12-21T10:15:30.000Z",
  "updatedAt": "2026-12-21T10:15:30.000Z"
}
```

- `slug` is unique, lowercase kebab-case, and uses only letters, numbers, and single hyphens.
- `isActive` defaults to `true` on create and is not accepted in the create body.
- Archiving sets `isActive` to `false`. Archived categories are excluded from the public listing but are not deleted.

#### `GET /api/v1/categories`

- Access: Public.
- Query: `page` (default `1`), `limit` (default `20`, max `100`).
- Returns only active categories, sorted by `name` ascending, using the standard collection envelope.
- Errors: `400 VALIDATION_ERROR`.

#### `GET /api/v1/admin/categories`

- Access: Admin.
- Query: `page` (default `1`), `limit` (default `20`, max `100`).
- Returns active and archived categories, sorted by `name` ascending, using the standard collection envelope.
- Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `403 FORBIDDEN`.

#### `POST /api/v1/categories`

- Access: Admin.
- Request body:

```json
{
  "name": "Outerwear",
  "slug": "outerwear",
  "description": "Jackets and coats."
}
```

- `name` is required, trimmed, 1–100 characters.
- `slug` is required, trimmed, 1–120 characters, and must match `^[a-z0-9]+(?:-[a-z0-9]+)*$`.
- `description` is optional or `null`, trimmed, maximum 1000 characters.
- Unknown fields are stripped.
- Success: `201 Created` with the category in `data`.
- Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `409 CONFLICT` when the slug already exists.

#### `PATCH /api/v1/categories/:id`

- Access: Admin.
- Request body: any non-empty subset of `name`, `slug`, `description`, `isActive`.
- Send `null` for `description` to clear it. Omitted fields remain unchanged.
- Unknown fields are stripped. A body with no known fields returns `400 VALIDATION_ERROR`.
- Success: `200 OK` with the updated category in `data`.
- Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 CONFLICT` when the new slug already exists.

#### `DELETE /api/v1/categories/:id`

- Access: Admin.
- Archives the category by setting `isActive` to `false`.
- Repeated archive requests succeed for an existing category.
- Success: `204 No Content`.
- Errors: `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

### Cart (Task 6.1 API and Task 6.2 UI implemented)

All cart endpoints require an authenticated user and operate only on that user's cart. Both customers and admins may use the cart. Authenticated cart responses use `Cache-Control: private, no-store`.

#### Cart model behavior

- Each user has at most one cart (`carts.userId` is unique).
- Cart items reference a product variant and store the requested quantity. `(cartId, variantId)` is unique, so adding the same variant again merges quantities into the existing row instead of creating a second row.
- Cart items do not reserve stock.
- Prices are always read from the database: the variant unit price is `product.basePrice + variant.priceAdjustment`.
- A variant can be added only when its product is `active` and the variant is active.
- The resulting quantity for the variant (`existing quantity + requested quantity`) must not exceed the variant's `stockQuantity`.

| Method | Path | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/cart` | Customer or Admin | Get current user's cart |
| `POST` | `/api/v1/cart/items` | Customer or Admin | Add a variant to the current user's cart |
| `PATCH` | `/api/v1/cart/items/:id` | Customer or Admin | Set current user's cart item quantity |
| `DELETE` | `/api/v1/cart/items/:id` | Customer or Admin | Remove current user's cart item |

#### `GET /api/v1/cart`

- Access: Customer or Admin. Returns an empty cart when the user has no cart yet.
- Success `data` contains `items`, `totalItems` (sum of item quantities), and `subtotal` (sum of server-calculated line totals).
- Each item uses the cart item shape shown below. Items are ordered by creation time ascending.
- Errors: `401 UNAUTHENTICATED`, `500 INTERNAL_ERROR`.

#### `POST /api/v1/cart/items`

- Request body:

```json
{
  "variantId": "6d60e6d0-8e14-4c20-a2e3-d4f5a6b7c8d9",
  "quantity": 2
}
```

- `variantId` is required, trimmed, 1–100 characters.
- `quantity` is required, a positive integer up to `2147483647`.
- Unknown fields, including client-supplied prices or totals, are stripped and ignored.
- If the variant is not already in the cart, a new item is created and the response is `201 Created`.
- If the variant is already in the cart, its quantity is increased by the requested quantity, subject to stock, and the response is `200 OK`.
- Success `data`:

```json
{
  "id": "cart-item-1",
  "cartId": "cart-1",
  "variantId": "6d60e6d0-8e14-4c20-a2e3-d4f5a6b7c8d9",
  "quantity": 2,
  "unitPrice": 259000,
  "lineTotal": 518000,
  "variant": {
    "id": "6d60e6d0-8e14-4c20-a2e3-d4f5a6b7c8d9",
    "productId": "6b6b0f9e-7d55-4a3f-9e2a-2f2b4c8d9e10",
    "sku": "LINEN-M-SAND",
    "size": "M",
    "colorName": "Sand",
    "colorCode": "#D8C3A5",
    "finalPrice": 259000,
    "stockQuantity": 12,
    "isActive": true
  },
  "product": {
    "id": "6b6b0f9e-7d55-4a3f-9e2a-2f2b4c8d9e10",
    "name": "Linen Shirt",
    "slug": "linen-shirt",
    "primaryImage": {
      "id": "8f2a1b3c-4d5e-4f6a-8b9c-0d1e2f3a4b5c",
      "publicUrl": "https://example.supabase.co/storage/v1/object/public/product-images/products/linen-shirt.webp",
      "altText": "Linen shirt front"
    }
  }
}
```

The cart `GET`, `POST`, and `PATCH` item product summary includes `primaryImage` with `id`, `publicUrl`, and `altText`, or `null` when no image exists. The image is selected by primary status, then sort order, then creation time.

- Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `404 NOT_FOUND` when the variant does not exist or its product/variant is unavailable, `409 CONFLICT` when the resulting cart quantity exceeds available stock.

#### `PATCH /api/v1/cart/items/:id`

- Access: Customer or Admin. `:id` is the cart item id; missing or non-owned items return the same `404 NOT_FOUND` response.
- Request body: `{ "quantity": 3 }`. `quantity` must be a positive integer up to `2147483647`; unknown fields are stripped.
- The quantity is replaced, not incremented. The server verifies that the item still references an active variant of an active product and that requested quantity does not exceed current stock.
- Success: `200 OK` with the updated cart item in `data`; prices and line total are recalculated from current database values.
- Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `404 NOT_FOUND` for missing/non-owned item or unavailable variant, `409 CONFLICT` when quantity exceeds stock.

#### `DELETE /api/v1/cart/items/:id`

- Access: Customer or Admin. Missing or non-owned items return the same `404 NOT_FOUND` response.
- Success: `204 No Content` with no response body. Repeating the request after removal returns `404 NOT_FOUND`.
- Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `404 NOT_FOUND`.

### Addresses (Task 6.3 implemented)

All address endpoints require an authenticated user and operate only on that user's addresses. Both customers and admins may manage their own addresses. Authenticated address responses use `Cache-Control: private, no-store`.

#### Address model behavior

- Addresses belong to a user; `addresses.userId` references `user.id` with cascade delete.
- Each user may have at most one default address, enforced by a partial unique index in PostgreSQL.
- The first address created for a user becomes the default automatically, even when `isDefault` is omitted or `false`.
- Creating or updating an address with `isDefault: true` clears the previous default for that user inside the same transaction.
- Deleting the current default address promotes the oldest remaining address for that user to default.
- The current default address cannot be explicitly unset through `PATCH`; set another address as default instead.
- Address listings are ordered by default first, then newest first.

#### Address resource

```json
{
  "id": "address-1",
  "recipientName": "Ayu Lestari",
  "phoneNumber": "+62 812-3456-7890",
  "addressLine": "Jl. Melati No. 12",
  "city": "Bandung",
  "province": "Jawa Barat",
  "postalCode": "40115",
  "notes": null,
  "isDefault": true,
  "createdAt": "2026-12-28T10:00:00.000Z",
  "updatedAt": "2026-12-28T11:00:00.000Z"
}
```

| Method | Path | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/addresses` | Customer or Admin (owner) | List the current user's addresses |
| `POST` | `/api/v1/addresses` | Customer or Admin (owner) | Create an address |
| `PATCH` | `/api/v1/addresses/:id` | Customer or Admin (owner) | Update an owned address |
| `DELETE` | `/api/v1/addresses/:id` | Customer or Admin (owner) | Delete an owned address |

#### `GET /api/v1/addresses`

- Query parameters: `page` (default `1`) and `limit` (default `20`, maximum `100`).
- Success: paginated collection envelope containing the current user's addresses.
- Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`.

#### `POST /api/v1/addresses`

- Request body fields:
  - `recipientName`: required, trimmed, 1–120 characters.
  - `phoneNumber`: required, trimmed, 6–30 characters, digits plus spaces, `+`, `-`, and parentheses only.
  - `addressLine`: required, trimmed, 1–255 characters.
  - `city`: required, trimmed, 1–100 characters.
  - `province`: required, trimmed, 1–100 characters.
  - `postalCode`: required, trimmed, 3–12 characters using letters, numbers, spaces, or hyphens.
  - `notes`: optional, trimmed, up to 500 characters; an empty string is stored as `null`.
  - `isDefault`: optional boolean.
- Unknown fields, including client-supplied `userId`, are stripped and ignored.
- Success: `201 Created` with the created address in `data`.
- Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `409 CONFLICT` when the single-default constraint is violated.

#### `PATCH /api/v1/addresses/:id`

- Access: Customer or Admin (owner). Missing or non-owned addresses return the same `404 NOT_FOUND` response.
- Request body accepts any subset of the address fields from `POST`, with the same validation rules, plus `notes: null` to clear notes. At least one field is required; unknown fields are stripped.
- `isDefault: true` makes this address the user's default. Sending `isDefault: false` for the current default address returns `409 CONFLICT`.
- Success: `200 OK` with the updated address in `data`.
- Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `404 NOT_FOUND`, `409 CONFLICT`.

#### `DELETE /api/v1/addresses/:id`

- Access: Customer or Admin (owner). Missing or non-owned addresses return the same `404 NOT_FOUND` response.
- Success: `204 No Content` with no response body.
- Deleting the default address promotes the oldest remaining address to default.
- Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `404 NOT_FOUND`.

### Wishlist (Task 6.4 implemented)

All wishlist endpoints require an authenticated user and operate only on that user's wishlist. Both customers and admins may manage their own wishlist. Authenticated wishlist responses use `Cache-Control: private, no-store`.

#### Wishlist model behavior

- Each user has at most one wishlist (`wishlists.userId` is unique).
- Wishlist items reference an active product. `(wishlistId, productId)` is unique, so adding the same product again returns the existing entry instead of creating a duplicate row.
- Wishlists and wishlist items are private to their owner. Missing and non-owned items return the same `404 NOT_FOUND` response.
- Wishlist items are ordered newest first.

| Method | Path | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/wishlist/items` | Customer or Admin (owner) | List the current user's wishlist items |
| `POST` | `/api/v1/wishlist/items` | Customer or Admin (owner) | Add a product to the current user's wishlist |
| `DELETE` | `/api/v1/wishlist/items/:id` | Customer or Admin (owner) | Remove an owned wishlist item |

#### Wishlist item resource

```json
{
  "id": "wishlist-item-1",
  "productId": "6b6b0f9e-7d55-4a3f-9e2a-2f2b4c8d9e10",
  "createdAt": "2026-12-31T09:00:00.000Z",
  "product": {
    "id": "6b6b0f9e-7d55-4a3f-9e2a-2f2b4c8d9e10",
    "name": "Linen Shirt",
    "slug": "linen-shirt",
    "basePrice": 249000,
    "status": "active",
    "category": {
      "id": "0f1c2f0a-7f5f-4f2a-9f5b-1b2c3d4e5f60",
      "name": "Shirts",
      "slug": "shirts"
    },
    "primaryImage": {
      "id": "8f2a1b3c-4d5e-4f6a-8b9c-0d1e2f3a4b5c",
      "publicUrl": "https://example.supabase.co/storage/v1/object/public/product-images/products/linen-shirt.webp",
      "altText": "Linen shirt front"
    }
  }
}
```

`primaryImage` is `null` when the product has no image. The selected image uses primary status, then sort order, then creation time.

#### `GET /api/v1/wishlist/items`

- Query parameters: `page` (default `1`) and `limit` (default `20`, maximum `100`).
- Success: paginated collection envelope containing the current user's wishlist items.
- Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`.

#### `POST /api/v1/wishlist/items`

- Request body:

```json
{
  "productId": "6b6b0f9e-7d55-4a3f-9e2a-2f2b4c8d9e10"
}
```

- `productId` is required, trimmed, 1–100 characters.
- Unknown fields, including client-supplied `userId`, are stripped and ignored.
- A new item returns `201 Created` with the created wishlist item in `data`.
- If the product is already saved, the existing item is returned with `200 OK`; duplicates are prevented.
- Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `404 NOT_FOUND` when the product does not exist or is not active.

#### `DELETE /api/v1/wishlist/items/:id`

- Access: Customer or Admin (owner). `:id` is the wishlist item id; missing or non-owned items return the same `404 NOT_FOUND` response.
- Success: `204 No Content` with no response body. Repeating the request after removal returns `404 NOT_FOUND`.
- Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `404 NOT_FOUND`.

### Reviews (Task 9.1 implemented)

Product reviews are written by customers with a delivered order containing the product. Public review responses include only `published` reviews. Authenticated submission and admin moderation responses use `Cache-Control: private, no-store`.

#### Review model behavior

- Each user may submit at most one review per product (`reviews.userId` + `reviews.productId` is unique).
- Eligibility requires an order owned by the user with status `delivered` and an order item for the product.
- `rating` is an integer from `1` to `5`. `content` is required, trimmed, and must be 10–1000 characters. Reviews have no title.
- New reviews default to `published`. Admins can change a review to `hidden` and restore it to `published`.
- Public review lists exclude hidden reviews. Public review responses expose only the author's id and name, not email.
- Product summary and detail responses expose `averageRating` and `reviewCount`, calculated only from `published` reviews. Hiding or restoring a review changes these aggregates.
- Reviews are ordered newest first by `createdAt`, then `id`.

#### Public review resource

```json
{
  "id": "1d5d1c1e-8f4a-4b7c-9a3e-2f6b8d0c4e21",
  "productId": "6b6b0f9e-7d55-4a3f-9e2a-2f2b4c8d9e10",
  "rating": 5,
  "content": "Comfortable fabric and accurate sizing.",
  "author": {
    "id": "user-id",
    "name": "Ayu Lestari"
  },
  "createdAt": "2026-12-31T10:00:00.000Z",
  "updatedAt": "2026-12-31T10:00:00.000Z"
}
```

#### `GET /api/v1/products/:id/reviews`

- Access: Public. `:id` is the active product id or slug.
- Query: `page` (default `1`), `limit` (default `20`, max `100`).
- Success: paginated collection of published reviews for the product.
- Errors: `400 VALIDATION_ERROR`, `404 NOT_FOUND` when the product does not exist or is not active.

#### `POST /api/v1/products/:id/reviews`

- Access: Authenticated customer with a delivered order containing the product.
- Request body:

```json
{
  "rating": 5,
  "content": "Comfortable fabric and accurate sizing."
}
```

- `rating` is a required integer from `1` to `5`.
- `content` is required, trimmed, and 10–1000 characters.
- Unknown fields, including client-supplied user ids, product ids, and status, are stripped and ignored.
- Success: `201 Created` with the created review in `data` (status `published`).
- Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `403 FORBIDDEN` when the user has no delivered order for the product, `404 NOT_FOUND` when the product is unavailable, `409 CONFLICT` when the user already reviewed the product.

#### Admin review resource

```json
{
  "id": "1d5d1c1e-8f4a-4b7c-9a3e-2f6b8d0c4e21",
  "productId": "6b6b0f9e-7d55-4a3f-9e2a-2f2b4c8d9e10",
  "rating": 5,
  "content": "Comfortable fabric and accurate sizing.",
  "status": "published",
  "customer": {
    "id": "user-id",
    "name": "Ayu Lestari",
    "email": "ayu@example.com"
  },
  "product": {
    "id": "6b6b0f9e-7d55-4a3f-9e2a-2f2b4c8d9e10",
    "name": "Linen Shirt",
    "slug": "linen-shirt"
  },
  "createdAt": "2026-12-31T10:00:00.000Z",
  "updatedAt": "2026-12-31T10:00:00.000Z"
}
```

#### `GET /api/v1/admin/reviews`

- Access: Admin.
- Query: `page` (default `1`), `limit` (default `20`, max `100`), optional `status` (`published` or `hidden`), optional `q` (maximum 100 characters; searches product name/slug, customer name/email, and review content).
- Success: paginated collection of reviews in the admin review format.
- Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `403 FORBIDDEN`.

#### `PATCH /api/v1/admin/reviews/:id`

- Access: Admin.
- Request body:

```json
{
  "status": "hidden"
}
```

- `status` is required and must be `published` or `hidden`. Unknown fields are stripped.
- Success: `200 OK` with the updated admin review in `data`.
- Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

### Orders and payments lifecycle

The `orders`, `order_items`, and `payments` tables and their status enums are implemented. Transactional checkout (`POST /api/v1/orders`), Midtrans Sandbox payment endpoints, and the owner-only payment status read endpoint are implemented in Tasks 7.2–7.4. Customer order history and detail endpoints are implemented in Task 7.5. Admin order list, detail, and fulfillment status endpoints are implemented in Task 8.1.

#### Order creation

| Method | Path | Access | Purpose |
|---|---|---|---|
| `POST` | `/api/v1/orders` | Customer or Admin (owner) | Create an order from the current user's cart |

##### Order resource

```json
{
  "id": "5f2e3d4c-6b7a-4c8d-9e0f-1a2b3c4d5e6f",
  "addressId": "0f1c2f0a-7f5f-4f2a-9f5b-1b2c3d4e5f60",
  "status": "pending",
  "subtotal": 518000,
  "shippingFee": 20000,
  "total": 538000,
  "shipping": {
    "recipientName": "Ayu Lestari",
    "phoneNumber": "+62 812-3456-7890",
    "addressLine": "Jl. Melati No. 12",
    "city": "Bandung",
    "province": "Jawa Barat",
    "postalCode": "40115",
    "notes": null
  },
  "items": [
    {
      "id": "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d",
      "productId": "6b6b0f9e-7d55-4a3f-9e2a-2f2b4c8d9e10",
      "variantId": "6d60e6d0-8e14-4c20-a2e3-d4f5a6b7c8d9",
      "productName": "Linen Shirt",
      "sku": "LINEN-M-SAND",
      "size": "M",
      "colorName": "Sand",
      "colorCode": "#D8C3A5",
      "unitPrice": 259000,
      "quantity": 2,
      "lineTotal": 518000
    }
  ],
  "payment": {
    "id": "4c3b2a1d-0e9f-4a8b-9c7d-6e5f4a3b2c1d",
    "status": "pending",
    "amount": 538000
  },
  "createdAt": "2026-12-29T10:15:30.000Z",
  "updatedAt": "2026-12-29T10:15:30.000Z"
}
```

##### `POST /api/v1/orders`

- Access: authenticated user. Both customers and admins can check out from their own cart.
- Request body:

```json
{
  "addressId": "0f1c2f0a-7f5f-4f2a-9f5b-1b2c3d4e5f60"
}
```

- `addressId` is required, trimmed, 1–100 characters, and must reference an address owned by the authenticated user. Missing or non-owned addresses return `404 NOT_FOUND`.
- Unknown fields, including client-supplied prices, totals, shipping fees, statuses, and user ids, are stripped and ignored.
- The server reads the authenticated user's cart and current database product/variant data. Unit price is `product.basePrice + variant.priceAdjustment`; line total, subtotal, flat shipping fee, and total are recalculated on the server. The flat shipping fee is configured by `SIMULATED_SHIPPING_FEE` in whole rupiah.
- A variant must be active, its product must be `active`, and the requested quantity must not exceed current stock. An empty cart, unavailable item, insufficient stock, stock contention, or out-of-range total returns `409 CONFLICT`.
- Checkout runs in a single serializable database transaction. It locks the user's cart row, validates the address and cart lines, deducts stock with guarded conditional updates, creates the order with immutable item snapshots and a `pending` payment whose `amount` equals the order total, then removes the purchased cart items. Any failure rolls back all order, payment, stock, and cart changes.
- Duplicate-submission protection: the cart row lock serializes concurrent checkout requests for the same user, and cart clearing happens in the same transaction. After a successful checkout, a repeated or concurrent duplicate request finds an empty cart and returns `409 CONFLICT` instead of creating another order.
- Success: `201 Created` with the order resource in `data`, with `Cache-Control: private, no-store`.
- Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `404 NOT_FOUND`, `409 CONFLICT`, `415 UNSUPPORTED_MEDIA_TYPE`, `500 INTERNAL_ERROR`.

#### Customer order history and detail

| Method | Path | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/orders` | Authenticated user (own orders) | List the user's orders, newest first |
| `GET` | `/api/v1/orders/:id` | Owner or Admin | Get one order with its purchase-time item snapshots |

##### `GET /api/v1/orders`

- Access: any authenticated user. Results are always filtered to orders owned by the authenticated user, including for admins.
- Query parameters: `page` (default `1`, integer `1` or greater) and `limit` (default `20`, integer from `1` to `100`). Unknown query parameters are ignored.
- Success: `200 OK` with a paginated `data` array of order resources and `meta.pagination` `{ "page", "limit", "total", "totalPages" }`, with `Cache-Control: private, no-store`.
- Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `500 INTERNAL_ERROR`.

##### `GET /api/v1/orders/:id`

- Access: authenticated owner or admin. Missing and non-owned orders return the same `404 NOT_FOUND` response.
- Success: `200 OK` with the full order resource in `data` (including shipping details and immutable item snapshots), with `Cache-Control: private, no-store`.
- Errors: `400 VALIDATION_ERROR` (invalid id), `401 UNAUTHENTICATED`, `404 NOT_FOUND`, `500 INTERNAL_ERROR`.

#### Admin order management

| Method | Path | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/admin/orders` | Admin | List, filter, and search all orders |
| `GET` | `/api/v1/admin/orders/:id` | Admin | Get any order with customer details |
| `PATCH` | `/api/v1/admin/orders/:id/status` | Admin | Update an order's fulfillment status |

All admin order endpoints require a valid `admin` session on the server. Guests receive `401 UNAUTHENTICATED`; authenticated non-admin users receive `403 FORBIDDEN`. Responses use `Cache-Control: private, no-store`.

Admin order resources use the same order resource shape documented above plus a `customer` object:

```json
{
  "customer": {
    "id": "9f1e2d3c-4b5a-4968-8776-655443322110",
    "name": "Ayu Lestari",
    "email": "ayu@example.com"
  }
}
```

##### `GET /api/v1/admin/orders`

- Access: Admin. Returns orders across all customers, newest first.
- Query parameters:
  - `page` (default `1`, integer `1` or greater) and `limit` (default `20`, integer from `1` to `100`).
  - `status`: optional fulfillment status filter: `pending`, `processing`, `shipped`, `delivered`, or `cancelled`.
  - `paymentStatus`: optional payment status filter: `pending`, `paid`, `failed`, or `refunded`.
  - `q`: optional trimmed search string, maximum 100 characters. Case-insensitive substring match against order id, customer name, customer email, shipping recipient name, and shipping phone number.
- Filters, search, and pagination compose together. Unknown query parameters are ignored.
- Success: `200 OK` with a paginated `data` array of admin order resources and `meta.pagination`, with `Cache-Control: private, no-store`.
- Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `500 INTERNAL_ERROR`.

##### `GET /api/v1/admin/orders/:id`

- Access: Admin. `:id` is the order id. Missing orders return `404 NOT_FOUND`.
- Success: `200 OK` with the full admin order resource in `data`, including customer details, shipping details, immutable item snapshots, and the payment summary/status, with `Cache-Control: private, no-store`.
- Errors: `400 VALIDATION_ERROR` (invalid id), `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `500 INTERNAL_ERROR`.

##### `PATCH /api/v1/admin/orders/:id/status`

- Access: Admin.
- Request body:

```json
{
  "status": "shipped"
}
```

- `status` is required and must be one of `pending`, `processing`, `shipped`, `delivered`, or `cancelled`. Unknown body fields, including `paymentStatus`, `payment`, `userId`, prices, totals, and stock values, are stripped and ignored.
- This endpoint updates only order fulfillment status. Payment status cannot be changed through it; payment status changes only through a signature-verified Midtrans notification.
- Only the admin fulfillment transitions in the allowed order status table are accepted: `processing` to `shipped`, and `shipped` to `delivered`. Every other transition, including payment-driven, reverse, terminal, and same-status changes, returns `409 INVALID_STATUS_TRANSITION`.
- The write is conditional on the current status observed by the server, so concurrent updates cannot force an invalid transition. Payment records, stock, totals, and shipping snapshots are not modified.
- Success: `200 OK` with the updated admin order resource in `data`, reflecting the server's authoritative status, with `Cache-Control: private, no-store`.
- Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 INVALID_STATUS_TRANSITION`, `415 UNSUPPORTED_MEDIA_TYPE`, `500 INTERNAL_ERROR`.

#### Admin dashboard

| Method | Path | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/admin/dashboard` | Admin | Get dashboard summary metrics and current operational lists |

##### `GET /api/v1/admin/dashboard`

- Access: Admin. Guests receive `401 UNAUTHENTICATED`; authenticated non-admin users receive `403 FORBIDDEN`.
- Query parameters:
  - `from`: optional start date in `YYYY-MM-DD` format (UTC calendar day).
  - `to`: optional inclusive end date in `YYYY-MM-DD` format (UTC calendar day). Must be on or after `from`.
  - Unknown query parameters are ignored.
- Period filtering applies only to `metrics.totalOrders` (orders created within the range) and `metrics.paidRevenue` (sum of `payments.amount` where payment status is `paid` and the related order was created within the range). Unpaid, failed, and refunded payments are excluded.
- `metrics.productCount`, `metrics.lowStockVariantCount`, `lowStockVariants`, and `recentOrders` always reflect current records and are not filtered by the period.
- Low-stock variants are active variants with stock quantity at or below 5 belonging to non-archived products. They are ordered by lowest stock first and limited to 10 entries; `metrics.lowStockVariantCount` reports the total count.
- `recentOrders` contains the latest 5 orders across all customers, newest first.
- Success: `200 OK` with `Cache-Control: private, no-store`. Response shape:

```json
{
  "success": true,
  "data": {
    "period": { "from": "2026-12-01", "to": "2026-12-31" },
    "metrics": {
      "totalOrders": 12,
      "paidRevenue": 4320000,
      "productCount": 8,
      "lowStockVariantCount": 3
    },
    "recentOrders": [
      {
        "id": "order-id",
        "createdAt": "2026-12-29T10:00:00.000Z",
        "total": 538000,
        "status": "processing",
        "paymentStatus": "paid",
        "customer": {
          "id": "user-id",
          "name": "Ayu Lestari",
          "email": "ayu@example.com"
        }
      }
    ],
    "lowStockVariants": [
      {
        "id": "variant-id",
        "productId": "product-id",
        "productName": "Linen Shirt",
        "productStatus": "active",
        "sku": "LINEN-M-SAND",
        "size": "M",
        "colorName": "Sand",
        "stockQuantity": 2
      }
    ]
  }
}
```

- Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `500 INTERNAL_ERROR`.

#### Model behavior

- Monetary values are whole-rupiah integers. Order `total` must equal `subtotal + shippingFee`; order item `lineTotal` must equal `unitPrice * quantity`; quantities must be positive and monetary values non-negative.
- Order fulfillment status (`OrderStatus`) is separate from payment status (`PaymentStatus`).
- Shipping details are copied onto the order at checkout. `orders.addressId` is an optional reference to the source address and becomes `null` if that address is deleted, so address changes or deletion do not alter order history.
- `order_items` store purchase-time snapshots: product name, SKU, size, color, unit price, quantity, and line total. Product and variant references remain for traceability. Order items have no update path after creation.
- Each order has at most one payment record, enforced by a unique `orderId`. `payments.amount` must equal the order total on the server. `payments.id` is used as the Midtrans `order_id`; `providerTransactionId` uniquely stores the Midtrans `transaction_id` when available.
- `orders.stockRestoredAt` guards stock restoration. A cancellation restores stock only when this field is still `null`, then records the timestamp in the same guarded transaction.

#### Allowed order status transitions

| From | To | Trigger |
|---|---|---|
| `pending` | `processing` | Verified payment becomes `paid` |
| `pending` | `cancelled` | Verified payment becomes `failed`; stock restored once |
| `processing` | `shipped` | Admin action |
| `shipped` | `delivered` | Admin action |

`delivered` and `cancelled` are terminal. Invalid transitions are rejected.

#### Allowed payment status transitions

| From | To | Trigger |
|---|---|---|
| `pending` | `paid` | Verified Midtrans notification: `settlement`, or `capture` with `fraud_status` `accept` |
| `pending` | `failed` | Verified Midtrans notification: `deny`, `cancel`, `expire`, or `failure` |
| `paid` | `refunded` | Reserved for future refund workflow; not implemented in v1 |

`pending` notifications and `capture` with `fraud_status` `challenge` leave the payment `pending`. Repeated or out-of-order notifications are no-ops; a `paid` payment is never downgraded. `failed` is terminal for the current payment; `refunded` is terminal and reserved.

### Payments (Midtrans Sandbox)

The Snap token and notification endpoints are implemented. Sandbox endpoints are hardcoded; production Midtrans endpoints and production keys are not supported.

| Method | Path | Access | Purpose |
|---|---|---|---|
| `POST` | `/api/v1/orders/:id/payments` | Customer or Admin (owner) | Create or reuse a Snap token |
| `GET` | `/api/v1/orders/:id/payment-status` | Customer or Admin (owner) | Read server-confirmed order and payment statuses |
| `POST` | `/api/v1/payments/midtrans/notification` | Signature | Receive payment status |

#### `POST /api/v1/orders/:id/payments`

- Access: authenticated user who owns the order.
- No request body. The amount comes from the server-side order total; `payments.id` is sent to Midtrans as `order_id`.
- Only an order with `pending` order status and `pending` payment status is payable. Other states return `409 INVALID_STATUS_TRANSITION`.
- If a Snap token and redirect URL are already stored for the payment, they are returned without calling Midtrans again.
- Otherwise the server calls the Midtrans Snap Sandbox endpoint with the server key and stores the returned token and redirect URL on the payment.
- Success: `200 OK` with `{ "token": "...", "redirectUrl": "..." }` in `data`, with `Cache-Control: private, no-store`.
- Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `404 NOT_FOUND` (missing or not owned), `409 INVALID_STATUS_TRANSITION` (order not payable), `409 CONFLICT` (inconsistent payment amount), `503 SERVICE_UNAVAILABLE` (Midtrans unreachable or invalid response).

#### `GET /api/v1/orders/:id/payment-status`

- Access: authenticated user who owns the order. Missing and non-owned orders return the same `404 NOT_FOUND` response.
- No request body. The API reads the order and payment status from the database; clients cannot provide or update either status.
- Success: `200 OK` with `{ "orderId": "...", "orderStatus": "processing", "paymentStatus": "paid" }` in `data`, with `Cache-Control: private, no-store`.
- Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `404 NOT_FOUND`.
- This endpoint is read-only. Payment status changes only after the server verifies a Midtrans notification signature.

#### `POST /api/v1/payments/midtrans/notification`

- Body is defined by Midtrans and uses snake_case. Unknown fields are ignored; `Content-Type` must be `application/json`.
- Required fields: `order_id`, `status_code`, `gross_amount`, `signature_key`, and `transaction_status`. Optional metadata fields include `transaction_id`, `fraud_status`, and `payment_type`.
- Verify `signature_key` before reading payment state: SHA512(`order_id` + `status_code` + `gross_amount` + `MIDTRANS_SIGNATURE_SECRET_KEY`), using the field values exactly as received. Invalid signatures return `403 FORBIDDEN`.
- `order_id` is the payment id. Unknown payments return `404 NOT_FOUND`.
- `gross_amount` is parsed as a whole-rupiah amount (optional `.00` decimals) and must equal both `payments.amount` and `orders.total`; otherwise the request returns `400 VALIDATION_ERROR` with a `body.gross_amount` detail.
- `settlement`, or `capture` with `fraud_status` `accept`, maps to `paid`; `pending`, `capture` with `fraud_status` `challenge`, and unhandled statuses are no-ops; `deny`, `cancel`, `expire`, and `failure` map to `failed`.
- Paid notifications run in a serializable transaction: the payment row is locked, `pending` payment becomes `paid` with provider metadata and `paidAt`, and a `pending` order becomes `processing`.
- Failed notifications run in a serializable transaction: the payment row is locked, the order transitions `pending` to `cancelled` while setting `stockRestoredAt`, each order item quantity is restored to its variant stock, and the payment becomes `failed` with provider metadata and `failedAt`. Any failure rolls back all changes.
- Repeated or out-of-order notifications return `200` and change nothing. A `paid` payment is never downgraded, and its stock is never restored. Stock restoration is guarded by payment status, order status, and `orders.stockRestoredAt`, so repeated notifications cannot double-restock inventory.
- If a `pending` payment belongs to an order that is no longer `pending`, the notification returns `409 INVALID_STATUS_TRANSITION` without changing state.
- Success: `200 OK` with `{ "received": true }` in `data`, with `Cache-Control: no-store`.
- Errors: `400 VALIDATION_ERROR`, `403 FORBIDDEN` (bad signature), `404 NOT_FOUND`, `409 INVALID_STATUS_TRANSITION`, `415 UNSUPPORTED_MEDIA_TYPE`.
