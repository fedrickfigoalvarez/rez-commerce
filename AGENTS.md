<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

<!-- BEGIN:nextjs-agent-feedback -->

## Report Next.js feedback

The project owner enabled `experimental.agentFeedback`, authorizing this feedback pass. When enabled, `next dev` writes this block and restores it if removed. Commit `AGENTS.md` with your work to keep the tree clean.

During the current user request, retain anonymized facts as feedback candidates for meaningful or recurring Next.js issues:

- Crashes, hangs, OOMs, or unexpected slowness
- Incorrect behavior, output, errors, or diagnostics
- Missing, unclear, or conflicting documentation
- Unexpected CLI, codemod, Skill, or upgrade behavior and non-obvious workarounds

Continue the current user request without reporting immediately. Routine debugging is not feedback. Verify changes before retaining them as feedback candidates. Never retain code, logs, paths, URLs, secrets, personal information, or project-specific data.

Retain qualifying friction even if it is later fixed or worked around; record the final outcome during the reporting pass.

Before the final response, run one reporting pass. If candidates remain, run `npx --no-install next internal agent-feedback-instructions` once from the directory whose `package.json` declares `next` without piping or truncating its output. Follow its output or error guidance. If a network sandbox blocks it, retry with network access; if it still returns no output, continue normally.

<!-- END:nextjs-agent-feedback -->

# AGENTS.md — Project Development Rules

These rules apply to all AI agents and contributors working in this repository.

## 1. Before Making Changes

- Read `docs/PRD.md`, `docs/TASKS.md`, `docs/DESIGN.md`, and `docs/API.md` before implementing project features.
- Inspect the existing codebase, package scripts, dependencies, and conventions before editing files.
- Identify the next unchecked task in `docs/TASKS.md` and work only on that task unless explicitly instructed otherwise.
- If existing code conflicts with project documentation, explain the conflict and ask before making a broad or destructive change.
- Do not assume a feature, dependency, route, or database table exists without inspecting the repository.

## 2. Scope Control

- Implement only what the user requested and what is required by the active task.
- Do not skip ahead to later tasks or implement multiple phases in one go.
- Do not add features, dependencies, services, abstractions, or configuration without a clear need and user approval when the change expands scope.
- Follow YAGNI: do not build speculative functionality for possible future requirements.
- Prefer the smallest complete solution that satisfies the acceptance criteria.
- Do not rewrite working code just to match personal preferences.

## 3. Architecture and Separation of Concerns

- Keep UI, HTTP handling, validation, business logic, and database access separate.
- Use Next.js App Router and Route Handlers for the application's REST API.
- Keep Route Handlers focused on HTTP concerns: parse requests, establish request context, invoke application logic, and return responses.
- Put business rules in focused service functions.
- Put database queries and persistence operations in repository/data-access modules where that separation is useful.
- Keep Zod schemas responsible for validating untrusted input at system boundaries.
- Keep shared infrastructure clients (database, Better Auth, Supabase Storage) in clearly named server-side modules.
- Avoid circular dependencies and unnecessary cross-feature coupling.
- Do not create pass-through layers or abstractions that add no meaningful responsibility.
- Follow the existing project structure; extend it consistently instead of reorganizing everything.

## 4. Code Quality

- Use TypeScript strict mode and preserve type safety.
- Avoid `any`. Use `unknown` and narrow the type when the data is genuinely unknown.
- Give variables, functions, types, and files clear, descriptive names.
- Keep functions focused; one function should have one clear responsibility.
- Prefer simple, readable code over clever or overly generic solutions.
- Apply DRY when duplication is meaningful, but do not abstract code prematurely.
- Apply KISS and single-responsibility principles.
- Avoid dead code, unused exports, unnecessary comments, and unexplained magic values.
- Add comments only when they clarify intent, constraints, or non-obvious decisions.
- Handle expected errors explicitly; do not silently swallow errors.

## 5. REST API Rules

- Use the `/api/v1` prefix for application REST endpoints.
- Follow correct HTTP methods and status codes.
- Validate request bodies, query parameters, and route parameters with Zod.
- Use a consistent success and error response format defined by the project.
- Apply pagination to collection endpoints where appropriate.
- Do not expose stack traces, SQL errors, secrets, or internal implementation details in API responses.
- Do not trust client-provided prices, totals, roles, ownership IDs, stock values, or payment states.
- Enforce authentication, authorization, and resource ownership on the server for every protected endpoint.
- Keep Better Auth's own authentication endpoints separate from application resource endpoints.
- Update API documentation when an endpoint's contract changes.

## 6. Database and Business Logic

- Use Supabase PostgreSQL through the project's configured Prisma setup.
- Make schema changes through migrations; do not rely on undocumented manual database edits.
- Define appropriate foreign keys, unique constraints, indexes, and delete behavior.
- Use safe numeric/database types for monetary values. Do not use floating-point arithmetic for currency.
- Store inventory at the product-variant level.
- Preserve purchase-time product, variant, SKU, and price details in order-item snapshots.
- Use database transactions for operations that must succeed or fail together, especially checkout and inventory changes.
- Prevent overselling and duplicate stock restoration.
- Keep payment status and order fulfillment status separate.
- Validate state transitions in server-side business logic.
- Never assume that frontend validation is sufficient.

## 7. Authentication, Authorization, and Security

- Use Better Auth for authentication.
- Support the application roles `customer` and `admin`.
- Role assignment and role changes must be controlled by trusted server-side processes.
- Never allow public registration or customer profile updates to grant admin privileges.
- Verify resource ownership on the server; customers may only access their own private resources.
- Protect admin pages and APIs independently. UI visibility is not authorization.
- Keep secrets in environment variables and server-only modules.
- Never commit `.env` files, credentials, access tokens, or private keys.
- Never expose database credentials, Better Auth secrets, or Supabase secret keys in client-side code.
- Validate and constrain file uploads, including file type, size, and generated object key.
- Do not log passwords, session tokens, payment credentials, or other secrets.
- Do not collect real payment credentials in the simulated payment flow.
- Use Midtrans Sandbox only; never add production keys or endpoints.
- Change payment status only from a signature-verified server webhook, never from browser callbacks.
- Keep the Midtrans Server Key and Signature Secret Key server-only.

## 8. Supabase Storage Rules

- Store product image files in Supabase Storage, not in the application repository or PostgreSQL.
- Store image metadata and object keys in PostgreSQL.
- Use signed upload URLs for browser-to-Storage uploads when following the approved upload flow.
- Generate object keys on the server; never trust arbitrary client-supplied storage paths.
- Keep the Supabase secret key server-side.
- Use the public bucket URL (`getPublicUrl`) to display images.
- Do not assume a bucket is public or invent a delivery URL.
- Handle failed uploads and image deletion without leaving misleading database records.

## 9. UI and Design Rules

- Follow `docs/DESIGN.md` for visual direction, color tokens, typography, spacing, and component behavior.
- Read `docs/DESIGN.md` before creating or changing any UI.
- Use shadcn/ui components and theme tokens. Do not hardcode colors or borders in application components; the shadcn `bg-black/10` dialog and sheet overlay is the only allowed exception.
- In dark mode, buttons must have no visible border. Keep `--border` and `--sidebar-border` at 10% and `--input` at 15%. In light mode, keep the strong Soft Pop borders.
- Verify affected UI screens in both light and dark mode before marking a task complete.
- If a UI requirement needs to deviate from `docs/DESIGN.md`, ask the user before proceeding.
- Keep the storefront product-focused, responsive, and accessible.
- Keep the admin dashboard clear and operational; avoid unnecessary cards and decorative elements.
- Reuse existing components when appropriate.
- Do not build a generic component abstraction for a single use case without a clear benefit.
- Provide loading, empty, error, success, and disabled states for data-driven interactions.
- Use semantic HTML, accessible labels, keyboard navigation, and visible focus states.
- Do not hardcode production products, customers, orders, dashboard metrics, or reviews.
- Do not use fake discounts, fake ratings, fake sales figures, or fabricated social proof.
- Do not claim an action succeeded until the server confirms success.
- Ensure product images preserve their intended aspect ratio and are not distorted.

## 10. Testing and Verification

After implementing a task:

- Run the relevant lint command.
- Run the TypeScript type check.
- Run relevant unit and integration tests.
- Run or update end-to-end tests for critical user flows when applicable.
- Verify the affected UI at relevant responsive sizes in both light and dark mode when UI changes are made.
- Add tests for business rules, validation, authorization, and failure cases—not only happy paths.
- For checkout and inventory work, test insufficient stock, concurrent updates where practical, transaction rollback, and duplicate requests.
- For payment simulation, test invalid transitions and ensure stock is not restored more than once.
- Do not claim checks passed if they were not run.
- If a check cannot run, state why and identify what remains unverified.

## 11. Dependencies and Configuration

- Prefer existing dependencies and platform capabilities.
- Before adding a dependency, explain why it is needed and check whether the current stack already provides the capability.
- Do not upgrade or replace major dependencies without explicit approval.
- Follow official documentation for the installed versions of Next.js, Better Auth, Prisma, Zod, and `@supabase/supabase-js`.
- Update `.env.example` when new environment variables are introduced; use placeholders only.
- Keep configuration minimal and avoid duplicate sources of truth.

## 12. Documentation and Task Tracking

- Keep `docs/PRD.md`, `docs/TASKS.md`, and `docs/DESIGN.md` aligned with implemented behavior.
- Update a task checkbox only after its acceptance criteria have been verified.
- Document important API contract, schema, or architecture changes.
- Do not generate large documentation files that repeat existing documentation without a clear need.
- If a requirement changes, identify which documents and tasks are affected before implementation.

## 13. Completion Report

At the end of each task, provide a concise report containing:

1. **Implemented:** what changed.
2. **Files changed:** the relevant file paths.
3. **Verification:** commands run and their results.
4. **Task status:** acceptance criteria completed or still pending.
5. **Limitations/blockers:** anything not implemented or not verified.
6. **Next task:** the next unchecked task, without starting it automatically.

If requirements are unclear, a security-sensitive decision is needed, or a destructive change is proposed, stop and ask the user before proceeding.
