import Link from "next/link";
import type { ReactNode } from "react";
import { ThemeToggle } from "@/components/ui/theme-toggle";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="relative flex flex-1 items-center justify-center bg-background px-4 py-12 text-foreground">
      <div className="absolute right-4 top-4 sm:right-6 sm:top-6">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-md">
        <Link
          href="/"
          className="font-display mb-8 flex flex-col items-center gap-2 text-center text-2xl uppercase tracking-[0.24em] text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-4 focus-visible:ring-offset-background"
        >
          <span>Rez Commerce</span>
          <span
            aria-hidden="true"
            className="h-0.5 w-10 rounded-full bg-highlight"
          />
        </Link>
        {children}
      </div>
    </main>
  );
}
