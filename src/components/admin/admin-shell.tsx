import type { ReactNode } from "react";
import Link from "next/link";
import { AdminNav } from "@/components/admin/admin-nav";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import type { AuthenticatedUser } from "@/lib/auth/guards";

export function AdminShell({
  user,
  children,
}: {
  user: AuthenticatedUser;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-1 flex-col bg-background text-foreground">
      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col lg:flex-row">
        <aside className="hidden w-60 shrink-0 flex-col border-r border-border bg-surface px-4 py-6 lg:flex">
          <Link
            href="/admin"
            className="flex flex-col gap-1 rounded-sm px-2 outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <span className="font-display text-lg font-semibold uppercase tracking-[0.18em] text-foreground">
              Rez Commerce
            </span>
            <span className="text-xs font-medium uppercase tracking-[0.2em] text-muted">
              Admin
            </span>
          </Link>
          <div className="mt-8">
            <p className="px-3 text-xs font-semibold uppercase tracking-[0.16em] text-muted">
              Catalog
            </p>
            <div className="mt-2">
              <AdminNav />
            </div>
          </div>
          <div className="mt-auto pt-8">
            <Link
              href="/"
              className="flex min-h-11 items-center rounded-sm px-3 py-2.5 text-sm font-medium text-muted transition-colors hover:bg-accent-soft/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              View storefront
            </Link>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="border-b border-border bg-surface">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
              <div className="min-w-0">
                <Link
                  href="/admin"
                  className="font-display text-base font-semibold uppercase tracking-[0.16em] text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent lg:hidden"
                >
                  Rez Commerce Admin
                </Link>
                <p className="hidden text-sm text-muted lg:block">
                  Catalog administration
                </p>
              </div>
              <div className="flex items-center gap-3">
                <div className="hidden text-right sm:block">
                  <p className="truncate text-sm font-medium text-foreground">
                    {user.name}
                  </p>
                  <p className="truncate text-xs text-muted">{user.email}</p>
                </div>
                <ThemeToggle />
                <SignOutButton />
              </div>
            </div>
            <div className="border-t border-border px-4 py-2 sm:px-6 lg:hidden">
              <AdminNav variant="mobile" />
            </div>
          </header>
          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
        </div>
      </div>
    </div>
  );
}
