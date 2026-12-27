import Link from "next/link";
import { cn } from "cn";
import { Button } from "@/components/ui/shadcn/button";
import type { PaginationMeta } from "@/lib/api/schemas";
import {
  buildCatalogHref,
  type CatalogQueryState,
} from "@/lib/storefront/catalog-params";

type CatalogPaginationProps = {
  query: CatalogQueryState;
  pagination: PaginationMeta;
  className?: string;
};

export function CatalogPagination({
  query,
  pagination,
  className,
}: CatalogPaginationProps) {
  const isPageInRange =
    query.page >= 1 && query.page <= pagination.totalPages;

  if (pagination.totalPages <= 1 || !isPageInRange) {
    return null;
  }

  const hasPrevious = pagination.page > 1;
  const hasNext = pagination.page < pagination.totalPages;
  const previousHref = buildCatalogHref({
    ...query,
    page: pagination.page - 1,
  });
  const nextHref = buildCatalogHref({
    ...query,
    page: pagination.page + 1,
  });

  return (
    <nav
      aria-label="Catalog pagination"
      className={cn(
        "flex flex-col items-center justify-between gap-4 border-t border-border pt-6 sm:flex-row",
        className,
      )}
    >
      <p className="text-sm text-muted-foreground">
        Page {pagination.page} of {pagination.totalPages}
      </p>
      <div className="flex items-center gap-2">
        {hasPrevious ? (
          <Button
            asChild
            variant="outline"
            className="min-h-11 rounded-sm bg-card px-5"
          >
            <Link href={previousHref} rel="prev">
              Previous
            </Link>
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            disabled
            className="min-h-11 rounded-sm bg-card px-5"
          >
            Previous
          </Button>
        )}
        {hasNext ? (
          <Button
            asChild
            variant="outline"
            className="min-h-11 rounded-sm bg-card px-5"
          >
            <Link href={nextHref} rel="next">
              Next
            </Link>
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            disabled
            className="min-h-11 rounded-sm bg-card px-5"
          >
            Next
          </Button>
        )}
      </div>
    </nav>
  );
}
