import Link from "next/link";
import { Suspense } from "react";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { getServerSession } from "@/lib/auth/session";

async function AuthStatus() {
  const session = await getServerSession();

  if (session) {
    return (
      <div className="flex flex-col items-center gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">
          Signed in as {session.user.name}
        </h1>
        <p className="text-sm text-[#77736D]">{session.user.email}</p>
        <SignOutButton />
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <h1 className="max-w-md text-2xl font-semibold tracking-tight">
        Shop the collection
      </h1>
      <p className="text-sm text-[#77736D]">
        Sign in or create an account to continue.
      </p>
      <nav className="mt-2 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/sign-in"
          className="inline-flex min-h-11 items-center rounded-sm bg-[#8A6A4F] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#75573F] outline-none focus-visible:ring-2 focus-visible:ring-[#8A6A4F] focus-visible:ring-offset-2"
        >
          Sign in
        </Link>
        <Link
          href="/sign-up"
          className="inline-flex min-h-11 items-center rounded-sm border border-[#E8E5DF] bg-white px-5 py-2.5 text-sm font-medium text-[#242321] transition hover:border-[#8A6A4F] outline-none focus-visible:ring-2 focus-visible:ring-[#8A6A4F] focus-visible:ring-offset-2"
        >
          Create account
        </Link>
      </nav>
    </div>
  );
}

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-8 bg-[#FAF9F6] px-6 py-16 text-center text-[#242321]">
      <p className="text-sm font-semibold uppercase tracking-[0.24em]">
        Rez Commerce
      </p>
      <Suspense
        fallback={
          <p className="text-sm text-[#77736D]" role="status">
            Loading account...
          </p>
        }
      >
        <AuthStatus />
      </Suspense>
    </main>
  );
}
