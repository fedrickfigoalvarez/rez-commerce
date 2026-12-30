import { cn } from "cn";
import { ProductCard } from "@/components/storefront/product-card";
import { ScrollReveal } from "@/components/storefront/scroll-reveal";
import type { ProductSummaryDto } from "@/lib/products/service";
import { getScrollRevealDelay } from "@/lib/storefront/scroll-reveal";

type ProductGridProps = {
  products: ProductSummaryDto[];
  preloadCount?: number;
  className?: string;
};

export function ProductGrid({
  products,
  preloadCount = 0,
  className,
}: ProductGridProps) {
  return (
    <ul
      role="list"
      className={cn(
        "grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-4 lg:gap-x-8 lg:gap-y-12",
        className,
      )}
    >
      {products.map((product, index) => (
        <ScrollReveal
          key={product.id}
          as="li"
          delay={getScrollRevealDelay(index)}
        >
          <ProductCard product={product} preload={index < preloadCount} />
        </ScrollReveal>
      ))}
    </ul>
  );
}
