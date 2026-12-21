import Link from "next/link";
import type { ReactNode } from "react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="flex flex-1 items-center justify-center bg-[#FAF9F6] px-4 py-12 text-[#242321]">
      <div className="w-full max-w-md">
        <Link
          href="/"
          className="mb-8 block text-center text-sm font-semibold uppercase tracking-[0.24em] text-[#242321] outline-none focus-visible:ring-2 focus-visible:ring-[#8A6A4F] focus-visible:ring-offset-4"
        >
          Rez Commerce
        </Link>
        {children}
      </div>
    </main>
  );
}
