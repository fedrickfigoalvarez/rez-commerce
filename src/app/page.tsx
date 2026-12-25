import Link from "next/link";
import { Suspense } from "react";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { Button } from "@/components/ui/shadcn/button";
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
          <Button
            asChild
            variant="outline"
            className="min-h-11 rounded-sm bg-card px-4 py-2.5"
          >
            <Link href="/account">My account</Link>
          </Button>
          {session.user.role === "admin" ? (
            <Button
              asChild
              variant="outline"
              className="min-h-11 rounded-sm bg-card px-4 py-2.5"
            >
              <Link href="/admin">Admin</Link>
            </Button>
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
        <Button asChild className="min-h-11 rounded-sm px-5 py-2.5">
          <Link href="/sign-in">Sign in</Link>
        </Button>
        <Button
          asChild
          variant="outline"
          className="min-h-11 rounded-sm bg-card px-5 py-2.5"
        >
          <Link href="/sign-up">Create account</Link>
        </Button>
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
