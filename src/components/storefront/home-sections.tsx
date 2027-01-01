import { Suspense } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ProductGrid } from "@/components/storefront/product-grid";
import { ProductGridSkeleton } from "@/components/storefront/product-grid-skeleton";
import { ScrollReveal } from "@/components/storefront/scroll-reveal";
import {
  StoreSection,
  StoreSectionHeading,
} from "@/components/storefront/store-section";
import { StoreSectionError } from "@/components/storefront/store-section-error";
import { Button } from "@/components/ui/shadcn/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/shadcn/skeleton";
import { ApiClientError } from "@/lib/api/client";
import type { CategoryDto } from "@/lib/categories/service";
import type { ProductSummaryDto } from "@/lib/products/service";
import {
  getHomepageBestSellingProducts,
  getHomepageCategories,
  getHomepageFeaturedProducts,
  getHomepageLatestProducts,
} from "@/lib/storefront/catalog";
import { getCategoryHref } from "@/lib/storefront/links";
import { getScrollRevealDelay } from "@/lib/storefront/scroll-reveal";

function CategoryLinksSkeleton() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Loading categories...</span>
      <div
        aria-hidden="true"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
      >
        {[0, 1, 2].map((item) => (
          <Skeleton key={item} className="h-28 w-full rounded-xl" />
        ))}
      </div>
    </div>
  );
}

function CategoryLinks({ categories }: { categories: CategoryDto[] }) {
  if (categories.length === 0) {
    return (
      <EmptyState
        title="No categories yet"
        description="Published categories will appear here once they are available."
      />
    );
  }

  return (
    <ul role="list" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {categories.map((category, index) => (
        <ScrollReveal
          key={category.id}
          as="li"
          delay={getScrollRevealDelay(index)}
        >
          <Link
            href={getCategoryHref(category.slug)}
            className="group flex h-full flex-col justify-between gap-6 rounded-xl border border-border bg-card p-5 outline-none transition-colors hover:border-primary focus-visible:ring-3 focus-visible:ring-ring/50 sm:p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1.5">
                <span className="block text-[0.6875rem] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h3 className="font-display text-xl font-semibold leading-tight text-foreground sm:text-2xl">
                  {category.name}
                </h3>
              </div>
              <ArrowUpRight
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary"
              />
            </div>
            {category.description ? (
              <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                {category.description}
              </p>
            ) : null}
          </Link>
        </ScrollReveal>
      ))}
    </ul>
  );
}

async function HomeCategoryList() {
  let categories: CategoryDto[];

  try {
    categories = await getHomepageCategories();
  } catch (error) {
    if (!(error instanceof ApiClientError)) {
      throw error;
    }

    console.error("Failed to load homepage categories:", error);

    return (
      <StoreSectionError message="Categories could not be loaded right now. Please try again." />
    );
  }

  return <CategoryLinks categories={categories} />;
}

export function HomeCategories() {
  return (
    <StoreSection
      id="categories"
      ariaLabelledBy="home-categories-title"
      className="border-b border-border"
    >
      <StoreSectionHeading
        id="home-categories-title"
        eyebrow="Browse"
        title="Shop by category"
        description="Explore the collection by category."
        action={
          <Button
            asChild
            variant="outline"
            className="min-h-11 rounded-sm bg-card px-5 py-2.5"
          >
            <Link href="/products">Shop all</Link>
          </Button>
        }
      />
      <div className="mt-8 sm:mt-10">
        <Suspense fallback={<CategoryLinksSkeleton />}>
          <HomeCategoryList />
        </Suspense>
      </div>
    </StoreSection>
  );
}

function LatestProductsList({
  products,
}: {
  products: ProductSummaryDto[];
}) {
  if (products.length === 0) {
    return (
      <EmptyState
        title="No new arrivals yet"
        description="New pieces will appear here as soon as they are published to the catalog."
      />
    );
  }

  return <ProductGrid products={products} />;
}

async function HomeLatestProductList() {
  let products: ProductSummaryDto[];

  try {
    products = await getHomepageLatestProducts();
  } catch (error) {
    if (!(error instanceof ApiClientError)) {
      throw error;
    }

    console.error("Failed to load homepage new arrivals:", error);

    return (
      <StoreSectionError message="New arrivals could not be loaded right now. Please try again." />
    );
  }

  return <LatestProductsList products={products} />;
}

export function HomeLatestProducts() {
  return (
    <StoreSection
      ariaLabelledBy="home-latest-title"
      className="border-b border-border"
    >
      <StoreSectionHeading
        id="home-latest-title"
        eyebrow="Just in"
        title="New arrivals"
        description="The newest pieces added to the catalog."
        action={
          <Button
            asChild
            variant="outline"
            className="min-h-11 rounded-sm bg-card px-5 py-2.5"
          >
            <Link href="/products?sortBy=createdAt&order=desc">View all</Link>
          </Button>
        }
      />
      <div className="mt-8 sm:mt-10">
        <Suspense fallback={<ProductGridSkeleton count={8} />}>
          <HomeLatestProductList />
        </Suspense>
      </div>
    </StoreSection>
  );
}

function FeaturedProductsList({
  products,
}: {
  products: ProductSummaryDto[];
}) {
  if (products.length === 0) {
    return (
      <EmptyState
        title="No featured pieces yet"
        description="Pieces from the collection will appear here as soon as they are available."
      />
    );
  }

  return <ProductGrid products={products} />;
}

async function HomeFeaturedProductList() {
  let products: ProductSummaryDto[];

  try {
    products = await getHomepageFeaturedProducts();
  } catch (error) {
    if (!(error instanceof ApiClientError)) {
      throw error;
    }

    console.error("Failed to load homepage featured products:", error);

    return (
      <StoreSectionError message="Featured products could not be loaded right now. Please try again." />
    );
  }

  return <FeaturedProductsList products={products} />;
}

export function HomeFeaturedProducts() {
  return (
    <StoreSection ariaLabelledBy="home-featured-title">
      <div className="rounded-xl border border-border bg-card p-5 sm:p-8 lg:p-10">
        <StoreSectionHeading
          id="home-featured-title"
          eyebrow="Featured collection"
          title="The edit"
          description="A selection of statement pieces from the current catalog."
          action={
            <Button
              asChild
              variant="outline"
              className="min-h-11 rounded-sm px-5 py-2.5"
            >
              <Link href="/products?sortBy=basePrice&order=desc">
                Shop the edit
              </Link>
            </Button>
          }
        />
        <div className="mt-8 sm:mt-10">
          <Suspense
            fallback={<ProductGridSkeleton count={4} />}
          >
            <HomeFeaturedProductList />
          </Suspense>
        </div>
      </div>
    </StoreSection>
  );
}

function BestSellingProductsList({
  products,
}: {
  products: ProductSummaryDto[];
}) {
  if (products.length === 0) {
    return (
      <EmptyState
        title="No best sellers yet"
        description="Best-selling pieces will appear here once paid orders include them."
      />
    );
  }

  return <ProductGrid products={products} />;
}

async function HomeBestSellingProductList() {
  let products: ProductSummaryDto[];

  try {
    products = await getHomepageBestSellingProducts();
  } catch (error) {
    if (!(error instanceof ApiClientError)) {
      throw error;
    }

    console.error("Failed to load homepage best sellers:", error);

    return (
      <StoreSectionError message="Best sellers could not be loaded right now. Please try again." />
    );
  }

  return <BestSellingProductsList products={products} />;
}

export function HomeBestSellingProducts() {
  return (
    <StoreSection
      ariaLabelledBy="home-best-selling-title"
      className="border-t border-border"
    >
      <StoreSectionHeading
        id="home-best-selling-title"
        eyebrow="Popular right now"
        title="Best sellers"
        description="The pieces customers have purchased most."
        action={
          <Button
            asChild
            variant="outline"
            className="min-h-11 rounded-sm bg-card px-5 py-2.5"
          >
            <Link href="/products">Shop all</Link>
          </Button>
        }
      />
      <div className="mt-8 sm:mt-10">
        <Suspense fallback={<ProductGridSkeleton count={4} />}>
          <HomeBestSellingProductList />
        </Suspense>
      </div>
    </StoreSection>
  );
}
