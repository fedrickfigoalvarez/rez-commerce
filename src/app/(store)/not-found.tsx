import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/shadcn/button";

export default function StoreNotFound() {
  return (
    <section className="mx-auto flex w-full max-w-3xl flex-1 items-center px-4 py-16 sm:px-6 lg:px-8">
      <EmptyState
        title="Page not found"
        description="The page you are looking for does not exist or is no longer available."
        action={
          <Button asChild className="min-h-11 rounded-sm px-5 py-2.5">
            <Link href="/">Back to home</Link>
          </Button>
        }
      />
    </section>
  );
}
