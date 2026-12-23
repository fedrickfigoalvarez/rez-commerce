import Link from "next/link";
import { Suspense } from "react";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { getServerSession } from "@/lib/auth/session";

async function AuthStatus() {
  const session = await getServerSession();

  if (session) {
    return (
      <div className="flex flex-col items-center gap-4">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
          Signed in as {session.user.name}
        </h1>
        <p className="text-sm text-muted-foreground">{session.user.email}</p>
        <nav className="flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/account"
            className="inline-flex min-h-11 items-center rounded-sm border border-border bg-card px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            My account
          </Link>
          {session.user.role === "admin" ? (
            <Link
              href="/admin"
              className="inline-flex min-h-11 items-center rounded-sm border border-border bg-card px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              Admin
            </Link>
          ) : null}
        </nav>
        <SignOutButton />
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <h1 className="font-display max-w-md text-3xl font-semibold tracking-tight text-foreground">
        Shop the collection
      </h1>
      <p className="text-sm text-muted-foreground">
        Sign in or create an account to continue.
      </p>
      <nav className="mt-2 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/sign-in"
          className="inline-flex min-h-11 items-center rounded-sm bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/80 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          Sign in
        </Link>
        <Link
          href="/sign-up"
          className="inline-flex min-h-11 items-center rounded-sm border border-border bg-card px-5 py-2.5 text-sm font-medium text-foreground transition-colors hover:border-primary outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          Create account
        </Link>
      </nav>
    </div>
  );
}

export default function Home() {
  return (
    <main className="relative flex flex-1 flex-col items-center justify-center gap-8 bg-background px-6 py-16 text-center text-foreground">
      <div className="absolute right-4 top-4 sm:right-6 sm:top-6">
        <ThemeToggle />
      </div>
      <div className="flex flex-col items-center gap-2">
        <p className="font-display text-xl uppercase tracking-[0.24em] text-foreground">
          Rez Commerce
        </p>
        <span
          aria-hidden="true"
          className="h-0.5 w-10 rounded-full bg-primary"
        />
      </div>
      <Suspense
        fallback={
          <p className="text-sm text-muted-foreground" role="status">
            Loading account...
          </p>
        }
      >
        <AuthStatus />
      </Suspense>
    </main>
  );
}
