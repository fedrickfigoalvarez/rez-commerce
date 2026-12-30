import { Suspense } from "react";
import Link from "next/link";
import {
  CatalogFiltersSidebar,
  CatalogMobileFilters,
} from "@/components/storefront/catalog-filters";
import { CatalogPagination } from "@/components/storefront/catalog-pagination";
import { CatalogSort } from "@/components/storefront/catalog-sort";
import { ProductGrid } from "@/components/storefront/product-grid";
import { ProductGridSkeleton } from "@/components/storefront/product-grid-skeleton";
import { ScrollReveal } from "@/components/storefront/scroll-reveal";
import { StoreSectionError } from "@/components/storefront/store-section-error";
import { EmptyState } from "@/components/ui/empty-state";
import { FeedbackAlert } from "@/components/ui/feedback-alert";
import { Button } from "@/components/ui/shadcn/button";
import { Skeleton } from "@/components/ui/shadcn/skeleton";
import { ApiClientError } from "@/lib/api/client";
import type { CategoryDto } from "@/lib/categories/service";
import {
  getCatalogCategories,
  getCatalogProducts,
} from "@/lib/storefront/catalog";
import {
  buildCatalogHref,
  countActiveCatalogFilters,
} from "@/lib/storefront/catalog-params";
import {
  parseCatalogSearchParams,
  type CatalogSearchParams,
} from "@/lib/storefront/catalog-query";

type ProductsPageProps = {
  searchParams: Promise<CatalogSearchParams>;
};

function CatalogIntro({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <header className="border-b border-border">
      <ScrollReveal className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
          Catalog
        </p>
        <h1 className="mt-2 font-display text-4xl font-semibold leading-tight tracking-tight text-foreground sm:text-5xl">
          {title}
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          {description}
        </p>
      </ScrollReveal>
    </header>
  );
}

function CatalogPageSkeleton() {
  return (
    <>
      <div className="border-b border-border">
        <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
            Catalog
          </p>
          <Skeleton aria-hidden="true" className="mt-3 h-12 w-64" />
          <Skeleton
            aria-hidden="true"
            className="mt-4 h-5 w-full max-w-2xl"
          />
        </div>
      </div>
      <div className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-10">
          <div aria-hidden="true" className="hidden lg:block">
            <Skeleton className="h-[420px] w-full rounded-xl" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-4 border-b border-border pb-4">
              <div aria-hidden="true" className="space-y-2">
                <Skeleton className="h-5 w-24" />
                <Skeleton className="h-4 w-40" />
              </div>
              <Skeleton aria-hidden="true" className="h-10 w-24" />
            </div>
            <ProductGridSkeleton
              count={8}
              className="mt-6 lg:grid-cols-3 xl:grid-cols-4"
            />
          </div>
        </div>
      </div>
    </>
  );
}

function InvalidCatalogQuery() {
  return (
    <>
      <CatalogIntro
        title="Catalog"
        description="Browse the collection and refine by category, price, size, and color."
      />
      <section className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6 lg:px-8">
        <FeedbackAlert tone="error">
          Some filters in this catalog link are invalid. Clear them and try
          again.
        </FeedbackAlert>
        <Button asChild className="mt-4 min-h-11 rounded-sm px-5">
          <Link href="/products">Clear filters</Link>
        </Button>
      </section>
    </>
  );
}

function CatalogLoadError() {
  return (
    <>
      <CatalogIntro
        title="Catalog"
        description="Browse the collection and refine by category, price, size, and color."
      />
      <section className="mx-auto w-full max-w-7xl flex-1 px-4 py-12 sm:px-6 lg:px-8">
        <StoreSectionError message="The catalog could not be loaded right now. Please try again." />
      </section>
    </>
  );
}

async function CatalogPageContent({ searchParams }: ProductsPageProps) {
  const parsedQuery = parseCatalogSearchParams(await searchParams);

  if (!parsedQuery.success) {
    return <InvalidCatalogQuery />;
  }

  const query = parsedQuery.query;
  const [productsResult, categoriesResult] = await Promise.allSettled([
    getCatalogProducts(query),
    getCatalogCategories(),
  ]);

  if (productsResult.status === "rejected") {
    const error = productsResult.reason;

    if (!(error instanceof ApiClientError)) {
      throw error;
    }

    console.error("Failed to load catalog products:", error);

    return <CatalogLoadError />;
  }

  let categories: CategoryDto[] = [];
  let categoriesUnavailable = false;

  if (categoriesResult.status === "fulfilled") {
    categories = categoriesResult.value;
  } else {
    const error = categoriesResult.reason;

    if (!(error instanceof ApiClientError)) {
      throw error;
    }

    console.error("Failed to load catalog categories:", error);
    categoriesUnavailable = true;
  }

  const { items: products, pagination } = productsResult.value;
  const activeCategory = query.category
    ? categories.find((category) => category.slug === query.category)
    : undefined;
  const activeFilterCount = countActiveCatalogFilters(query);
  const queryKey = buildCatalogHref(query);
  const pageStart =
    pagination.total === 0
      ? 0
      : (pagination.page - 1) * pagination.limit + 1;
  const pageEnd = Math.min(
    pagination.page * pagination.limit,
    pagination.total,
  );
  const isPageOutOfRange =
    pagination.total > 0 &&
    (query.page > pagination.totalPages || pageStart > pagination.total);
  const resultSummary =
    pagination.total === 0
      ? "No products found"
      : isPageOutOfRange
        ? `Page ${query.page} is beyond the last page`
        : `Showing ${pageStart}–${pageEnd} of ${pagination.total} ${
            pagination.total === 1 ? "product" : "products"
          }`;
  const headingTitle =
    activeCategory?.name ?? (query.category ? "Products" : "All products");
  const headingDescription =
    activeCategory?.description ??
    "Browse the collection and refine by category, price, size, and color.";

  return (
    <>
      <CatalogIntro title={headingTitle} description={headingDescription} />
      <div className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-10">
          <aside className="hidden lg:block">
            <div className="sticky top-24">
              <CatalogFiltersSidebar
                key={`sidebar-${queryKey}`}
                categories={categories}
                categoriesUnavailable={categoriesUnavailable}
                query={query}
              />
            </div>
          </aside>
          <section aria-labelledby="catalog-results-title" className="min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
              <div>
                <h2
                  id="catalog-results-title"
                  className="text-lg font-semibold tracking-tight text-foreground"
                >
                  Products
                </h2>
                <p
                  className="mt-1 text-sm text-muted-foreground"
                  aria-live="polite"
                >
                  {resultSummary}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="hidden lg:block">
                  <CatalogSort query={query} />
                </div>
                <div className="lg:hidden">
                  <CatalogMobileFilters
                    key={`mobile-${queryKey}`}
                    categories={categories}
                    categoriesUnavailable={categoriesUnavailable}
                    query={query}
                  />
                </div>
              </div>
            </div>
            <div className="mt-6">
              {products.length === 0 ? (
                isPageOutOfRange ? (
                  <EmptyState
                    title="No products on this page"
                    description={`This catalog has ${pagination.total} ${
                      pagination.total === 1 ? "product" : "products"
                    } across ${pagination.totalPages} ${
                      pagination.totalPages === 1 ? "page" : "pages"
                    }.`}
                    action={
                      <Button
                        asChild
                        className="min-h-11 rounded-sm px-5 py-2.5"
                      >
                        <Link href={buildCatalogHref({ ...query, page: 1 })}>
                          Back to first page
                        </Link>
                      </Button>
                    }
                  />
                ) : activeFilterCount > 0 ? (
                  <EmptyState
                    title="No products match your filters"
                    description="Try adjusting your search or clearing one or more filters."
                    action={
                      <Button
                        asChild
                        variant="outline"
                        className="min-h-11 rounded-sm bg-card px-5 py-2.5"
                      >
                        <Link
                          href={buildCatalogHref({
                            sortBy: query.sortBy,
                            order: query.order,
                            limit: query.limit,
                          })}
                        >
                          Clear filters
                        </Link>
                      </Button>
                    }
                  />
                ) : (
                  <EmptyState
                    title="No products yet"
                    description="Published products will appear here once they are available."
                  />
                )
              ) : (
                <ProductGrid
                  products={products}
                  preloadCount={4}
                  className="lg:grid-cols-3 xl:grid-cols-4"
                />
              )}
            </div>
            <CatalogPagination
              query={query}
              pagination={pagination}
              className="mt-10"
            />
          </section>
        </div>
      </div>
    </>
  );
}

export default function ProductsPage({ searchParams }: ProductsPageProps) {
  return (
    <main className="flex flex-1 flex-col">
      <Suspense fallback={<CatalogPageSkeleton />}>
        <CatalogPageContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
