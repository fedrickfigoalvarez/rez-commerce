import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, ImageOff } from "lucide-react";
import { Button } from "@/components/ui/shadcn/button";
import { Skeleton } from "@/components/ui/shadcn/skeleton";
import { ScrollReveal } from "@/components/storefront/scroll-reveal";
import { ApiClientError } from "@/lib/api/client";
import { formatIdr } from "@/lib/format";
import type { ProductSummaryDto } from "@/lib/products/service";
import { getHomepageLatestProducts } from "@/lib/storefront/catalog";
import { getProductDetailHref } from "@/lib/storefront/links";

function HeroSpotlightSkeleton() {
  return (
    <div role="status" aria-live="polite" className="mx-auto w-full max-w-md lg:mx-0">
      <span className="sr-only">Loading featured piece...</span>
      <Skeleton
        aria-hidden="true"
        className="aspect-[4/5] w-full rounded-xl"
      />
    </div>
  );
}

function HeroEditorialPanel() {
  return (
    <div className="mx-auto flex aspect-[4/5] w-full max-w-md flex-col justify-between rounded-xl border border-border bg-card p-6 sm:p-8 lg:mx-0">
      <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.24em] text-muted-foreground">
        The collection
      </p>
      <div className="space-y-3">
        <p className="font-display text-5xl font-semibold italic leading-none text-foreground sm:text-6xl">
          Rez
        </p>
        <span aria-hidden="true" className="block h-px w-12 bg-border" />
        <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
          New pieces appear here as they arrive in the catalog.
        </p>
      </div>
      <span
        aria-hidden="true"
        className="flex size-10 items-center justify-center rounded-full border border-border text-muted-foreground"
      >
        <ImageOff className="size-4" />
      </span>
    </div>
  );
}

function HeroSpotlightCard({ product }: { product: ProductSummaryDto }) {
  const primaryImage = product.primaryImage;

  if (!primaryImage) {
    return <HeroEditorialPanel />;
  }

  const imageAlt = primaryImage.altText?.trim() || product.name;

  return (
    <Link
      href={getProductDetailHref(product.slug)}
      aria-label={`${product.name} by ${product.category.name}`}
      className="group relative mx-auto block aspect-[4/5] w-full max-w-md overflow-hidden rounded-xl border border-border bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background lg:mx-0"
    >
      <Image
        src={primaryImage.publicUrl}
        alt={imageAlt}
        fill
        preload
        sizes="(min-width: 1024px) 40vw, (min-width: 640px) 28rem, 100vw"
        className="object-cover transition-transform duration-500 ease-out motion-safe:group-hover:scale-[1.02]"
      />
      <div className="absolute inset-x-0 bottom-0 p-3 sm:p-4">
        <div className="rounded-lg border border-border bg-card/95 p-4 backdrop-blur-sm">
          <p className="flex items-center justify-between gap-3 text-[0.6875rem] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            <span>{product.category.name}</span>
            <ArrowUpRight
              aria-hidden="true"
              className="size-3.5 shrink-0 transition-colors group-hover:text-primary"
            />
          </p>
          <div className="mt-1 flex items-baseline justify-between gap-4">
            <p className="text-base font-medium leading-snug text-foreground sm:text-lg">
              {product.name}
            </p>
            <p className="shrink-0 text-sm font-semibold tracking-tight text-foreground">
              {formatIdr(product.basePrice)}
            </p>
          </div>
        </div>
      </div>
    </Link>
  );
}

async function HeroSpotlight() {
  let product: ProductSummaryDto | null = null;

  try {
    const products = await getHomepageLatestProducts();
    product = products.find((item) => item.primaryImage !== null) ?? null;
  } catch (error) {
    if (!(error instanceof ApiClientError)) {
      throw error;
    }

    console.error("Failed to load the homepage hero product:", error);
  }

  if (!product) {
    return <HeroEditorialPanel />;
  }

  return <HeroSpotlightCard product={product} />;
}

export function HomeHero() {
  return (
    <section aria-labelledby="home-hero-title" className="border-b border-border">
      <div className="mx-auto grid w-full max-w-7xl gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-center lg:gap-16 lg:px-8 lg:py-20">
        <ScrollReveal className="max-w-xl space-y-6">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-muted-foreground">
            Contemporary everyday fashion
          </p>
          <h1
            id="home-hero-title"
            className="font-display text-4xl font-semibold leading-[1.08] tracking-tight text-foreground sm:text-5xl lg:text-6xl"
          >
            The everyday, considered.
          </h1>
          <p className="max-w-md text-base leading-relaxed text-muted-foreground sm:text-lg">
            A calm wardrobe of contemporary pieces, chosen for easy layering
            and everyday rotation.
          </p>
          <div className="flex flex-col gap-3 pt-2 sm:flex-row">
            <Button asChild className="min-h-11 rounded-sm px-5 py-2.5">
              <Link href="/products?sortBy=createdAt&order=desc">
                Shop new arrivals
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="min-h-11 rounded-sm bg-card px-5 py-2.5"
            >
              <Link href="/#categories">Browse categories</Link>
            </Button>
          </div>
        </ScrollReveal>
        <ScrollReveal className="w-full lg:justify-self-end" delay={0.08}>
          <Suspense fallback={<HeroSpotlightSkeleton />}>
            <HeroSpotlight />
          </Suspense>
        </ScrollReveal>
      </div>
    </section>
  );
}
