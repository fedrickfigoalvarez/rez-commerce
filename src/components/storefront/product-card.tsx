import Image from "next/image";
import Link from "next/link";
import { ImageOff } from "lucide-react";
import { cn } from "cn";
import { formatIdr } from "@/lib/format";
import type { ProductSummaryDto } from "@/lib/products/service";
import { getProductDetailHref } from "@/lib/storefront/links";

type ProductCardProps = {
  product: ProductSummaryDto;
  preload?: boolean;
  className?: string;
};

export function ProductCard({
  product,
  preload = false,
  className,
}: ProductCardProps) {
  const primaryImage = product.primaryImage;
  const imageAlt = primaryImage?.altText?.trim() || product.name;

  return (
    <article className={cn("group h-full", className)}>
      <Link
        href={getProductDetailHref(product.slug)}
        className="flex h-full flex-col rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        <div className="relative aspect-[4/5] overflow-hidden rounded-xl border border-border bg-muted">
          {primaryImage ? (
            <Image
              src={primaryImage.publicUrl}
              alt={imageAlt}
              fill
              preload={preload}
              sizes="(min-width: 1024px) 25vw, 50vw"
              className="object-cover transition-transform duration-500 ease-out motion-safe:group-hover:scale-[1.03]"
            />
          ) : (
            <div
              aria-hidden="true"
              className="flex h-full items-center justify-center text-muted-foreground"
            >
              <ImageOff className="size-7" />
            </div>
          )}
        </div>
        <div className="mt-3 flex flex-1 flex-col gap-1">
          <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            {product.category.name}
          </p>
          <h3 className="line-clamp-2 text-base font-medium leading-snug text-foreground">
            {product.name}
          </h3>
          <p className="mt-auto pt-1 text-sm font-semibold tracking-tight text-foreground">
            {formatIdr(product.basePrice)}
          </p>
        </div>
      </Link>
    </article>
  );
}
