import type { Metadata } from "next";
import Link from "next/link";
import { ProfileForm } from "@/components/account/profile-form";
import { Button } from "@/components/ui/shadcn/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { requireUser } from "@/lib/auth/guards";
import { getAdminDashboardHref } from "@/lib/auth/navigation";

export const instant = false;

export const metadata: Metadata = {
  title: "Profile",
};

export default async function AccountPage() {
  const user = await requireUser();
  const adminDashboardHref = getAdminDashboardHref(user.role);

  return (
    <section aria-labelledby="profile-title" className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
          Account
        </p>
        <h1
          id="profile-title"
          className="mt-2 font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl"
        >
          Profile
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Manage the name shown on your account and review your sign-in
          details.
        </p>
      </header>

      <div className="space-y-5 rounded-xl border border-border bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-foreground">
              Account details
            </h2>
            <p className="mt-1 break-all text-sm text-muted-foreground">
              {user.email}
            </p>
          </div>
          <StatusBadge tone={user.role === "admin" ? "accent" : "neutral"}>
            {user.role === "admin" ? "Admin" : "Customer"}
          </StatusBadge>
        </div>

        <ProfileForm initialName={user.name} />

        {adminDashboardHref ? (
          <div className="border-t border-border pt-5">
            <Button asChild className="min-h-11 rounded-sm px-4 py-2.5">
              <Link href={adminDashboardHref}>Admin Dashboard</Link>
            </Button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
