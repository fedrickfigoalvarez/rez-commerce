import Link from "next/link";

const footerLinkClassName =
  "rounded-sm text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50";

export function StoreFooter() {
  return (
    <footer className="border-t border-border bg-background print:hidden">
      <div className="mx-auto grid w-full max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-[1.5fr_1fr_1fr] lg:px-8">
        <div className="space-y-3">
          <Link
            href="/"
            className="inline-flex rounded-sm font-display text-base font-semibold uppercase tracking-[0.18em] text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            Rez Commerce
          </Link>
          <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
            Contemporary everyday fashion, presented with a calm and simple
            shopping experience.
          </p>
        </div>
        <div>
          <h2 className="text-sm font-semibold text-foreground">Shop</h2>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <Link href="/products" className={footerLinkClassName}>
                Shop all
              </Link>
            </li>
            <li>
              <Link
                href="/products?sortBy=createdAt&order=desc"
                className={footerLinkClassName}
              >
                New arrivals
              </Link>
            </li>
            <li>
              <Link href="/#categories" className={footerLinkClassName}>
                Categories
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <h2 className="text-sm font-semibold text-foreground">Account</h2>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <Link href="/account" className={footerLinkClassName}>
                Account
              </Link>
            </li>
            <li>
              <Link href="/sign-in" className={footerLinkClassName}>
                Sign in
              </Link>
            </li>
            <li>
              <Link href="/sign-up" className={footerLinkClassName}>
                Create account
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-border">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-1 px-4 py-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>Rez Commerce</p>
          <p>Demo storefront. No real payments are processed.</p>
        </div>
      </div>
    </footer>
  );
}
