import { Skeleton } from "@/components/ui/shadcn/skeleton";

export default function CartLoading() {
  return (
    <main
      role="status"
      aria-live="polite"
      className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 sm:py-14 lg:px-8"
    >
      <span className="sr-only">Loading your cart...</span>
      <Skeleton aria-hidden="true" className="h-12 w-56" />
      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-5">
          <Skeleton className="h-36 w-full rounded-xl" />
          <Skeleton className="h-36 w-full rounded-xl" />
        </div>
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    </main>
  );
}
