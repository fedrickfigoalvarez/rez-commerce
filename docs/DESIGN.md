# DESIGN — Fashion E-Commerce Platform

> **Status:** Initial design direction  
> **Companion document:** `PRD.md`  
> **Visual direction:** Modern editorial fashion, clean, minimal, product-first

---

## 1. Design Vision

Create a modern fashion storefront that feels like a curated clothing brand rather than a generic admin template.

The customer experience should be editorial, image-led, calm, and easy to shop. Product photography is the main visual element. Typography, whitespace, and restrained colors should support the products rather than compete with them.

The admin dashboard should use the same brand foundations but prioritize clarity, density, and operational efficiency.

### Design principles

1. **Product-first:** photography and product information take priority.
2. **Clear hierarchy:** customers should quickly understand product name, price, variants, and availability.
3. **Quiet visual language:** avoid excessive gradients, shadows, borders, and decorative cards.
4. **Consistent interactions:** buttons, forms, selectors, and feedback behave consistently.
5. **Responsive by default:** mobile shopping is a first-class experience.
6. **Accessible:** readable contrast, keyboard support, visible focus, and semantic structure.

---

## 2. Brand Direction

### 2.1 Suggested identity

Working direction: **Contemporary Everyday Fashion**.

The catalog can contain casual clothing, streetwear-inspired pieces, essentials, footwear, and accessories. The interface should remain neutral enough to support different fashion categories.

The store uses **Rez Commerce** as its working name and temporary text wordmark. Do not invent a final store name or logo; the final brand identity remains to be decided.

### 2.2 Color palette

Use the **shadcn/ui theme tokens** defined in the global CSS file (Tailwind v4). That CSS is the source of truth.

| Token                    | Light                           | Dark                            |
| ------------------------ | ------------------------------- | ------------------------------- |
| `background`             | `oklch(0.9789 0.0082 121.6272)` | `oklch(0 0 0)`                  |
| `foreground`             | `oklch(0 0 0)`                  | `oklch(1 0 0)`                  |
| `card / popover`         | `oklch(1 0 0)`                  | `oklch(0.2455 0.0217 257.2823)` |
| `primary`                | `oklch(0.5106 0.2301 276.9656)` | `oklch(0.6801 0.1583 276.9349)` |
| `primary-foreground`     | `oklch(1 0 0)`                  | `oklch(0 0 0)`                  |
| `secondary`              | `oklch(0.7038 0.1230 182.5025)` | `oklch(0.7845 0.1325 181.9120)` |
| `secondary-foreground`   | `oklch(1 0 0)`                  | `oklch(0 0 0)`                  |
| `muted`                  | `oklch(0.9551 0 0)`             | `oklch(0.3211 0 0)`             |
| `muted-foreground`       | `oklch(0.3211 0 0)`             | `oklch(0.8452 0 0)`             |
| `accent`                 | `oklch(0.6934 0.1883 332.1834)` | `oklch(0.6916 0.1851 333.6372)` |
| `accent-foreground`      | `oklch(0 0 0)`                  | `oklch(0 0 0)`                  |
| `destructive`            | `oklch(0.6368 0.2078 25.3313)`  | `oklch(0.7106 0.1661 22.2162)`  |
| `destructive-foreground` | `oklch(1 0 0)`                  | `oklch(0 0 0)`                  |
| `border`                 | `oklch(0 0 0)`                  | `oklch(1 0 0 / 10%)`            |
| `input`                  | `oklch(0.5555 0 0)`             | `oklch(1 0 0 / 15%)`            |
| `ring`                   | `oklch(0.7853 0.1041 274.7134)` | `oklch(0.6801 0.1583 276.9349)` |

`chart-1`–`chart-5` and the `sidebar-*` tokens follow the same CSS file.

Status tokens are defined in `src/app/globals.css` and mapped to Tailwind color utilities through `@theme inline`:

| Token     | Light                  | Dark                            |
| --------- | ---------------------- | ------------------------------- |
| `success` | `oklch(0.48 0.12 150)` | `oklch(0.8003 0.1821 151.7110)` |
| `warning` | `oklch(0.50 0.11 70)`  | `oklch(0.8790 0.1534 91.6054)`  |

Guidelines:

- Use `primary` for primary buttons, links, and active navigation.
- Use `secondary` for supporting actions and badges. In the light theme, put black text on it (white is only about 2.5:1).
- In shadcn, `accent` is the hover/highlight surface (menus, ghost buttons), not the primary action color.
- `ring` is faint on the light background (about 1.9:1); use `primary` where focus must be clearly visible.
- `destructive` is for destructive actions and errors. In the light theme it is below 4.5:1 for small text, so pair it with an icon and use large or bold labels.
- Pair status colors with text or icons.
- Use `success` and `warning` tokens for matching status badges and feedback.
- Use semantic tokens only; do not hardcode color values.
- Follow system color preference by default; a user-selected theme is stored and applied through the `.dark` class on `<html>`.
- Radius is `1rem`; shadows stay very subtle.

#### Borders and inputs

- In dark mode, never use solid white for borders. `--border` is `oklch(1 0 0 / 10%)` for cards and dividers, `--input` is `oklch(1 0 0 / 15%)`, and `--sidebar-border` is `oklch(1 0 0 / 10%)`.
- In dark mode, buttons have no border. Render buttons with the shadcn `Button` component, including button links via `<Button asChild><Link ... /></Button>`. Do not add custom border classes to buttons.
- Keep non-button borders (cards, tables, dividers) through the tokens above; do not remove them.
- Light mode keeps its strong black borders. This is intentional and must not be changed.
- Set border colors only through tokens. Do not add `border-white` or hardcoded border colors in components.
- Do not overwrite existing files in `components/ui`; some are customized.
- If a border looks wrong, check the token in the global CSS before editing a component.
- After pasting a theme from tweakcn, restore the dark `--border`, `--input`, and `--sidebar-border` values above and keep the font, `success`, and `warning` variables.
- Check every new screen in both light and dark mode.

### 2.3 Typography

Use two web fonts loaded through `next/font/google` in the root layout:

- UI, body, navigation, buttons, forms, prices, product names, and metadata: **Plus Jakarta Sans** (`font-sans`; default body font).
- Display and editorial moments: **Playfair Display** (`font-display`).

Usage rules:

- Use Playfair Display selectively for hero headings, primary storefront page headings, collection titles, and editorial moments.
- Do not use Playfair Display for long body copy, labels, buttons, forms, prices, or small UI controls.
- Use Plus Jakarta Sans for all remaining UI, including admin tables and operational screens.
- Do not add additional font families without a strong reason.
- Prioritize readability and keep type sizes and weights consistent.

Typography hierarchy:

- Display heading: large, editorial, short — Playfair Display.
- Page heading: clear and compact — Playfair Display on storefront pages; Plus Jakarta Sans in admin screens.
- Section heading: medium weight — Plus Jakarta Sans.
- Product name: Plus Jakarta Sans, readable, not oversized.
- Price: Plus Jakarta Sans, visually prominent.
- Metadata: Plus Jakarta Sans, smaller and muted, but still legible.

Avoid using too many font sizes or weights.

---

## 3. Layout and Spacing

Use a consistent spacing scale based on Tailwind's spacing utilities.

### Storefront

- Centered content container with a sensible maximum width.
- Generous whitespace around editorial sections.
- Product grid with consistent image ratios and gaps.
- Sticky or persistent header only if it does not obstruct content.
- Keep filter controls easy to access on mobile.

### Admin

- Sidebar navigation on desktop.
- Collapsible navigation or drawer on smaller screens.
- Main content area with clear page title and primary action.
- Tables for operational data rather than turning every row into a card.
- Use compact but comfortable spacing.

### Suggested breakpoints

Use Tailwind defaults unless the project already defines custom breakpoints:

- Mobile: below `sm`.
- Tablet: `md`.
- Desktop: `lg` and above.

Do not optimize only for a single desktop screenshot.

---

## 4. Storefront Information Architecture

Suggested customer routes:

```text
/
 /products
 /products/[slug]
 /categories/[slug]
 /cart
 /checkout
 /checkout/payment/[orderId]
 /account
 /account/profile
 /account/addresses
 /account/orders
 /account/orders/[orderId]
 /account/wishlist
 /sign-in
 /sign-up
```

### 4.1 Header

Include:

- `Rez Commerce` temporary text wordmark.
- Primary navigation: Shop, Categories, New Arrivals.
- Search entry point.
- Account entry point.
- Admin dashboard link for users with the `admin` role.
- Wishlist shortcut where appropriate.
- Cart icon with item count.

Behavior:

- Mobile navigation must be keyboard accessible.
- Search should have a clear open, input, loading, and no-results state.
- Show the Admin Dashboard link only to signed-in admins; it points to `/admin`.
- Cart count should reflect the current signed-in user's cart, including admins.

### 4.2 Homepage

Suggested section order:

1. Header.
2. Editorial hero with a strong fashion image and concise copy.
3. Featured category links.
4. New arrivals product grid.
5. Featured collection or editorial banner.
6. Best sellers, when real data exists.
7. Newsletter section only if a real subscription feature is implemented; otherwise omit.
8. Footer.

Avoid fake urgency banners, fake discounts, and invented social proof.

### 4.3 Product listing

Desktop:

- Page title and optional category description.
- Filter controls in a sidebar or horizontal toolbar.
- Product grid, typically 3–4 columns depending on width.

Mobile:

- Compact title and result count.
- Filter and sort controls accessible through a drawer/sheet.
- Product grid typically 2 columns.
- Filters must be keyboard accessible and easy to clear.

Product card:

- Consistent image aspect ratio.
- Product name.
- Price.
- Optional color swatches when actual variant data exists.
- Optional badge such as New only when derived from real product data/rules.
- Clear hover/focus behavior.
- Entire card may link to detail, but nested interactive controls must not create invalid nested links.

### 4.4 Product detail

Suggested layout:

- Breadcrumbs.
- Image gallery.
- Product name and price.
- Short description.
- Color selector.
- Size selector.
- Stock/availability message.
- Quantity selector.
- Add-to-cart button.
- Product details and care information.
- Reviews when the review feature is implemented.

Important interaction rules:

- Selected color and size must be visually explicit.
- Unavailable variants are disabled and explained.
- Add-to-cart has idle, loading, success, and error states.
- Do not imply an item was added before the API confirms success.

### 4.5 Cart and checkout

Cart:

- Clear item image, name, variant, unit price, quantity, and line subtotal.
- Quantity controls and remove action.
- Order summary with subtotal, shipping estimate, and total.
- Empty cart state with a route back to shopping.

Checkout:

- Address selection.
- Order summary.
- Simulated flat-rate shipping.
- Clear total.
- Place order action with loading and error states.

Payment (Midtrans Sandbox):

- Clearly state that this is a demo and no real money is charged.
- Pay button opens Midtrans Snap; do not build custom card or bank forms.
- Provide success, pending, and failed screens using server-confirmed status.
- Explain the resulting order and payment statuses.
- Receipt: simple single-column, print-friendly layout with a "DEMO" note.

### 4.6 Customer account

Use a simple account navigation:

- Profile.
- Addresses.
- Orders.
- Wishlist.

Order history should show:

- Order reference.
- Date.
- Total.
- Payment status.
- Fulfillment status.
- Link to detail.

Use text labels alongside status colors.

---

## 5. Admin Design

Suggested admin routes:

```text
/admin
/admin/products
/admin/products/new
/admin/products/[id]/edit
/admin/categories
/admin/reviews
/admin/orders
/admin/orders/[id]
/admin/customers
```

### 5.1 Admin shell

- Desktop sidebar with clear active state.
- Top bar with page context and account menu.
- Main content with title, description, and primary action.
- Responsive navigation on mobile.

Navigation groups:

- Overview: Dashboard.
- Catalog: Products, Categories, Reviews.
- Sales: Orders.
- Customers: Customers.

Do not add navigation links for features that are not implemented.

### 5.2 Dashboard

Use a small number of meaningful summary metrics:

- Total orders.
- Paid revenue.
- Product count.
- Low-stock variants.

Below metrics:

- Recent orders table.
- Low-stock list.
- Filter order count and paid revenue by an optional inclusive date range; keep current catalog and recent-order lists unfiltered.
- Flag active variants with 5 or fewer units, ordered by lowest stock first.

Avoid excessive cards, decorative charts, and fabricated data.

### 5.3 Product management

Product list:

- Search.
- Status filter.
- Category filter.
- Product image thumbnail.
- Name, category, price, status, updated date.
- Edit and archive actions.

Product form:

- Basic information.
- Category.
- Description.
- Base price.
- Publication status.
- Variant editor.
- Image manager.

Variant editor should make size, color, SKU, and stock easy to scan and edit.

Image manager:

- Upload progress.
- Preview.
- Primary image selection.
- Reordering.
- Remove action with confirmation.

### 5.4 Order management

Order list:

- Order reference.
- Customer.
- Date.
- Total.
- Payment status.
- Fulfillment status.

Order detail:

- Customer and shipping details.
- Item snapshot.
- Payment information.
- Status history if implemented.
- Allowed status transition controls.

Do not show controls for invalid transitions.

### 5.5 Tables, forms, and feedback

Tables:

- Use clear column headings.
- Keep row actions predictable.
- Support horizontal overflow or a deliberate responsive alternative.
- Provide loading, empty, and error states.

Forms:

- Always show labels.
- Show field-level validation messages.
- Preserve user input after recoverable errors.
- Disable submit while a request is pending.
- Show success feedback after server confirmation.

Destructive actions:

- Require confirmation when data may be lost or a significant state change occurs.
- Explain the effect in plain language.

---

## 6. Component Inventory

Build reusable components only when they have a clear repeated use case.

### Shared UI

- Button
- Input
- Textarea
- Select
- Checkbox
- Radio group
- Badge/status label
- Dialog/confirmation dialog
- Dropdown menu
- Tabs
- Skeleton
- Empty state
- Error state
- Pagination
- Toast/feedback

### Storefront

- StoreHeader
- StoreFooter
- MobileNavigation
- ProductCard
- ProductGrid
- ProductGallery
- VariantSelector
- QuantitySelector
- PriceDisplay
- ProductFilters
- SortControl
- CartItem
- OrderSummary
- AddressCard
- OrderStatus

### Admin

- AdminSidebar
- AdminHeader
- PageHeader
- DataTable
- ProductForm
- VariantEditor
- ProductImageManager
- OrderStatusControl
- MetricSummary

Use **shadcn/ui** for shared primitives and the admin shell. Add only the components that are needed, and style them through the theme tokens.

---

## 7. Interaction and State Guidelines

Every data-driven UI should account for:

- Initial/loading state.
- Success state.
- Empty state.
- Validation state.
- Recoverable error state.
- Disabled/pending state.

Rules:

- Server data is authoritative.
- Never hardcode production product, order, customer, or dashboard data.
- Use optimistic updates only where rollback behavior is implemented.
- Avoid duplicate submissions.
- Preserve filters and pagination in the URL where useful.
- Provide clear feedback after mutations.
- Do not rely on color alone for selected, error, or status states.

---

## 8. Responsive and Accessibility Requirements

- Use semantic landmarks and heading hierarchy.
- All interactive controls must be keyboard accessible.
- Show visible focus indicators.
- Provide labels for form controls.
- Use descriptive alt text for meaningful product images.
- Use empty alt text for purely decorative images.
- Ensure dialogs manage focus correctly.
- Do not use tiny tap targets on mobile.
- Ensure tables have a mobile strategy.
- Respect reduced-motion preferences.
- Maintain readable contrast and text sizing.

---

## 9. Image and Content Direction

Photography is central to a fashion store.

Guidelines:

- Use consistent product photography backgrounds where possible.
- Prefer high-quality, well-lit product images.
- Use consistent aspect ratios in catalog grids.
- Product detail gallery may use a larger portrait ratio.
- Avoid stretching images.
- Use object-fit behavior intentionally.
- Keep source images optimized for web delivery.
- Provide meaningful alt text.

Do not use arbitrary remote image URLs in production content. Product images should use the public Supabase Storage URL and records from the API.

For development placeholders, use clearly identified local placeholder assets or seed records. Do not present placeholders as real products.

---

## 10. Design Quality Checklist

Before considering a screen complete, verify:

- [ ] Screen follows the shared visual direction.
- [ ] Layout works on mobile, tablet, and desktop.
- [ ] Typography hierarchy is consistent.
- [ ] Spacing and alignment are consistent.
- [ ] Primary and secondary actions are visually distinct.
- [ ] Forms have labels and validation feedback.
- [ ] Loading, empty, error, and success states exist.
- [ ] Keyboard navigation and focus states work.
- [ ] Product imagery is not distorted.
- [ ] No fabricated business data or fake social proof is shown.
- [ ] Components are reused where appropriate without over-abstraction.
- [ ] The screen follows the product scope in `PRD.md`.
