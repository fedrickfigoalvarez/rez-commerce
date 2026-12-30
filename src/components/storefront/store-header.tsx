import { Suspense } from "react";
import Link from "next/link";
import { Menu } from "lucide-react";
import { MobileNavigation } from "@/components/storefront/mobile-navigation";
import { StoreAccountLink } from "@/components/storefront/store-account-link";
import { StoreCartLink } from "@/components/storefront/store-cart-link";
import { StoreNav } from "@/components/storefront/store-nav";
import { StoreSearchForm } from "@/components/storefront/store-search-form";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { Button } from "@/components/ui/shadcn/button";
import { Skeleton } from "@/components/ui/shadcn/skeleton";

function AccountLinkFallback() {
  return (
    <>
      <span className="sr-only">Loading account...</span>
      <Skeleton
        aria-hidden="true"
        className="size-10 shrink-0 rounded-full"
      />
    </>
  );
}

function MobileNavigationFallback() {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label="Loading navigation menu"
      disabled
      className="size-10 rounded-full md:hidden"
    >
      <Menu className="size-5" aria-hidden="true" />
    </Button>
  );
}

function StoreNavFallback() {
  return (
    <nav aria-label="Primary navigation" aria-hidden="true">
      <ul className="flex items-center gap-1">
        <li><Skeleton className="h-10 w-14 rounded-full" /></li>
        <li><Skeleton className="h-10 w-24 rounded-full" /></li>
        <li><Skeleton className="h-10 w-28 rounded-full" /></li>
      </ul>
    </nav>
  );
}

export function StoreHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85 print:hidden">
      <div className="mx-auto flex min-h-16 w-full max-w-7xl items-center gap-2 px-4 sm:gap-3 sm:px-6 lg:px-8">
        <Suspense fallback={<MobileNavigationFallback />}>
          <MobileNavigation />
        </Suspense>
        <Link
          href="/"
          className="min-w-0 shrink truncate rounded-sm font-display text-sm font-semibold uppercase tracking-[0.14em] text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:text-base sm:tracking-[0.18em]"
        >
          Rez Commerce
        </Link>
        <div className="ml-2 hidden md:block">
          <Suspense fallback={<StoreNavFallback />}>
            <StoreNav />
          </Suspense>
        </div>
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <div className="hidden w-52 lg:block xl:w-64">
            <StoreSearchForm id="desktop-store-search" />
          </div>
          <Suspense fallback={<AccountLinkFallback />}>
            <StoreAccountLink />
          </Suspense>
          <StoreCartLink />
          <div className="hidden sm:block">
            <ThemeToggle />
          </div>
        </div>
      </div>
    </header>
  );
}
