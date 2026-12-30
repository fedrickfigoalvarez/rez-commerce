import type { ReactNode } from "react";
import { AccountNav } from "@/components/account/account-nav";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { requireUser } from "@/lib/auth/guards";

export default async function AccountLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await requireUser();

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 sm:py-14 lg:px-8 print:max-w-none print:p-0">
      <div className="grid gap-8 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-12 print:block">
        <aside className="space-y-4 print:hidden">
          <div className="rounded-xl border border-border bg-card p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
              My account
            </p>
            <p className="mt-3 truncate text-sm font-semibold text-foreground">
              {user.name}
            </p>
            <p className="break-all text-sm text-muted-foreground">
              {user.email}
            </p>
            <div className="mt-5">
              <AccountNav />
            </div>
          </div>
          <SignOutButton />
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </main>
  );
}
