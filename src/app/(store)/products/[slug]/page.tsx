import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { ProductGallery } from "@/components/storefront/product-gallery";
import { ProductPurchasePanel } from "@/components/storefront/product-purchase-panel";
import { ProductReviews } from "@/components/storefront/product-reviews";
import { RatingStars } from "@/components/storefront/rating-stars";
import { ScrollReveal } from "@/components/storefront/scroll-reveal";
import { StoreSectionError } from "@/components/storefront/store-section-error";
import { Button } from "@/components/ui/shadcn/button";
import { Skeleton } from "@/components/ui/shadcn/skeleton";
import { ApiClientError } from "@/lib/api/client";
import { getAuthenticatedUser } from "@/lib/auth/guards";
import { getStorefrontProductDetail } from "@/lib/storefront/catalog";
import { getCategoryHref } from "@/lib/storefront/links";
import { getWishlistItemIdForProduct } from "@/lib/wishlist/service";

type ProductDetailPageProps = {
  params: Promise<{ slug: string }>;
};

function ProductDetailSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-10 lg:px-8"
    >
      <span className="sr-only">Loading product details...</span>
      <Skeleton aria-hidden="true" className="h-4 w-64" />
      <div
        aria-hidden="true"
        className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-12"
      >
        <Skeleton className="aspect-[4/5] w-full rounded-xl" />
        <div className="space-y-4">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-10 w-3/4" />
          <Skeleton className="h-8 w-32" />
          <Skeleton className="h-5 w-full max-w-sm" />
          <div className="flex gap-2 pt-2">
            <Skeleton className="h-11 w-24 rounded-sm" />
            <Skeleton className="h-11 w-24 rounded-sm" />
            <Skeleton className="h-11 w-24 rounded-sm" />
          </div>
          <div className="flex gap-2 pt-2">
            <Skeleton className="size-11 rounded-sm" />
            <Skeleton className="size-11 rounded-sm" />
            <Skeleton className="size-11 rounded-sm" />
          </div>
          <Skeleton className="h-12 w-full rounded-sm" />
        </div>
      </div>
    </div>
  );
}

function ProductDetailLoadError() {
  return (
    <section className="mx-auto w-full max-w-3xl flex-1 px-4 py-16 sm:px-6 lg:px-8">
      <StoreSectionError message="This product could not be loaded right now. Please try again." />
      <Button
        asChild
        variant="outline"
        className="mt-4 min-h-11 rounded-sm bg-card px-5 py-2.5"
      >
        <Link href="/products">Back to catalog</Link>
      </Button>
    </section>
  );
}

async function ProductDetailContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const identifier = slug.trim();

  if (!identifier || identifier.length > 150) {
    notFound();
  }

  let product;

  try {
    product = await getStorefrontProductDetail(identifier);
  } catch (error) {
    if (error instanceof ApiClientError) {
      if (error.status === 404 || error.code === "NOT_FOUND") {
        notFound();
      }

      console.error("Failed to load product details:", error);

      return <ProductDetailLoadError />;
    }

    throw error;
  }

  let wishlistItemId: string | null = null;

  try {
    const user = await getAuthenticatedUser();

    if (user) {
      wishlistItemId = await getWishlistItemIdForProduct(user.id, product.id);
    }
  } catch (error) {
    console.error("Failed to load wishlist state:", error);
  }

  return (
    <article className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
      <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
        <ol role="list" className="flex flex-wrap items-center gap-1.5">
          <li>
            <Link
              href="/"
              className="rounded-sm outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              Home
            </Link>
          </li>
          <li aria-hidden="true">
            <ChevronRight className="size-3.5" />
          </li>
          <li>
            <Link
              href="/products"
              className="rounded-sm outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              Products
            </Link>
          </li>
          <li aria-hidden="true">
            <ChevronRight className="size-3.5" />
          </li>
          <li>
            <Link
              href={getCategoryHref(product.category.slug)}
              className="rounded-sm outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {product.category.name}
            </Link>
          </li>
          <li aria-hidden="true">
            <ChevronRight className="size-3.5" />
          </li>
          <li aria-current="page" className="truncate text-foreground">
            {product.name}
          </li>
        </ol>
      </nav>

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-12 xl:gap-16">
        <ScrollReveal>
          <ProductGallery
            key={product.id}
            productName={product.name}
            images={product.images}
          />
        </ScrollReveal>
        <ScrollReveal className="min-w-0" delay={0.06}>
          <Link
            href={getCategoryHref(product.category.slug)}
            className="inline-flex rounded-sm text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {product.category.name}
          </Link>
          <h1 className="mt-2 font-display text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-4xl">
            {product.name}
          </h1>

          <div className="mt-3">
            {product.reviewCount > 0 && product.averageRating !== null ? (
              <a
                href="#reviews"
                className="inline-flex flex-wrap items-center gap-2 rounded-sm text-sm text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <RatingStars rating={product.averageRating} />
                <span className="font-semibold text-foreground">
                  {product.averageRating.toFixed(1)}
                </span>
                <span>
                  ({product.reviewCount}{" "}
                  {product.reviewCount === 1 ? "review" : "reviews"})
                </span>
              </a>
            ) : (
              <a
                href="#reviews"
                className="inline-flex rounded-sm text-sm text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                No reviews yet
              </a>
            )}
          </div>

          <ProductPurchasePanel
            key={product.id}
            product={product}
            initialWishlistItemId={wishlistItemId}
          />

          <section
            aria-labelledby="product-details-title"
            className="mt-10 border-t border-border pt-6"
          >
            <h2
              id="product-details-title"
              className="text-sm font-semibold uppercase tracking-[0.18em] text-foreground"
            >
              Product details
            </h2>
            {product.description ? (
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-muted-foreground sm:text-base">
                {product.description}
              </p>
            ) : (
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                No description is available for this product.
              </p>
            )}
          </section>
        </ScrollReveal>
      </div>

      <ProductReviews
        identifier={product.slug}
        averageRating={product.averageRating}
        reviewCount={product.reviewCount}
      />
    </article>
  );
}

export default function ProductDetailPage({ params }: ProductDetailPageProps) {
  return (
    <main className="flex flex-1 flex-col">
      <Suspense fallback={<ProductDetailSkeleton />}>
        <ProductDetailContent params={params} />
      </Suspense>
    </main>
  );
}
