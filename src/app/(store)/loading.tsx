import { Skeleton } from "@/components/ui/shadcn/skeleton";

export default function StoreLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="mx-auto w-full max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8"
    >
      <span className="sr-only">Loading page...</span>
      <div aria-hidden="true" className="space-y-4">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-12 w-full max-w-xl" />
        <Skeleton className="h-5 w-full max-w-md" />
      </div>
      <div
        aria-hidden="true"
        className="grid grid-cols-2 gap-4 lg:grid-cols-4"
      >
        {[0, 1, 2, 3, 4, 5, 6, 7].map((item) => (
          <div key={item} className="space-y-3">
            <Skeleton className="aspect-[4/5] w-full rounded-xl" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/3" />
          </div>
        ))}
      </div>
    </div>
  );
}
