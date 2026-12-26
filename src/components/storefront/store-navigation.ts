export type StoreNavigationItem = {
  href: string;
  label: string;
};

export const storeNavigation: readonly StoreNavigationItem[] = [
  { href: "/products", label: "Shop" },
  { href: "/#categories", label: "Categories" },
  { href: "/products?sortBy=createdAt&order=desc", label: "New Arrivals" },
];

export function isStoreNavItemActive(pathname: string, href: string): boolean {
  if (href.includes("?") || href.includes("#")) {
    return false;
  }

  const path = href.split(/[?#]/)[0] ?? href;

  if (path === "/") {
    return pathname === "/";
  }

  return pathname === path || pathname.startsWith(`${path}/`);
}
