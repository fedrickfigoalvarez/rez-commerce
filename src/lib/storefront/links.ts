export function getProductDetailHref(slug: string): string {
  return `/products/${encodeURIComponent(slug)}`;
}

export function getCategoryHref(slug: string): string {
  return `/products?category=${encodeURIComponent(slug)}`;
}
