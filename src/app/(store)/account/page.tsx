import type { Metadata } from "next";
import Link from "next/link";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { requireUser } from "@/lib/auth/guards";

export const instant = false;

export const metadata: Metadata = {
  title: "Account",
};

export default async function AccountPage() {
  const user = await requireUser();

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 bg-background px-6 py-16 text-center text-foreground">
      <p className="text-sm uppercase tracking-[0.24em] text-muted">Account</p>
      <h1 className="font-display text-3xl font-semibold tracking-tight">
        Welcome, {user.name}
      </h1>
      <p className="text-sm text-muted">{user.email}</p>
      <p className="rounded-full border border-accent/30 bg-accent-soft px-3 py-1 text-xs font-medium uppercase tracking-wide text-accent-strong">
        {user.role}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded-sm border border-border bg-surface px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          Back to home
        </Link>
        <SignOutButton />
      </div>
    </main>
  );
}
