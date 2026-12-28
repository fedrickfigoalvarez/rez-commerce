import type { Metadata } from "next";
import Link from "next/link";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { Button } from "@/components/ui/shadcn/button";
import { requireUser } from "@/lib/auth/guards";
import { getAdminDashboardHref } from "@/lib/auth/navigation";

export const instant = false;

export const metadata: Metadata = {
  title: "Account",
};

export default async function AccountPage() {
  const user = await requireUser();
  const adminDashboardHref = getAdminDashboardHref(user.role);

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 bg-background px-6 py-16 text-center text-foreground">
      <p className="text-sm uppercase tracking-[0.24em] text-muted-foreground">
        Account
      </p>
      <h1 className="font-display text-3xl font-semibold tracking-tight">
        Welcome, {user.name}
      </h1>
      <p className="text-sm text-muted-foreground">{user.email}</p>
      <p className="rounded-full border border-primary/30 bg-secondary px-3 py-1 text-xs font-medium uppercase tracking-wide text-secondary-foreground">
        {user.role}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        {adminDashboardHref ? (
          <Button asChild className="min-h-11 rounded-sm px-4 py-2.5">
            <Link href={adminDashboardHref}>Admin Dashboard</Link>
          </Button>
        ) : null}
        <Button
          asChild
          variant="outline"
          className="min-h-11 rounded-sm bg-card px-4 py-2.5"
        >
          <Link href="/">Back to home</Link>
        </Button>
        <SignOutButton />
      </div>
    </main>
  );
}
