"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "cn";
import {
  isStoreNavItemActive,
  storeNavigation,
} from "@/components/storefront/store-navigation";

type StoreNavProps = {
  orientation?: "horizontal" | "vertical";
  onNavigate?: () => void;
  className?: string;
};

export function StoreNav({
  orientation = "horizontal",
  onNavigate,
  className,
}: StoreNavProps) {
  const pathname = usePathname();
  const isVertical = orientation === "vertical";

  return (
    <nav aria-label="Primary navigation" className={className}>
      <ul
        className={cn(
          isVertical ? "flex flex-col gap-1" : "flex items-center gap-1",
        )}
      >
        {storeNavigation.map((item) => {
          const active = isStoreNavItemActive(pathname, item.href);

          return (
            <li key={item.label}>
              <Link
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-full outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
                  isVertical
                    ? "flex min-h-11 items-center px-3 py-2.5 text-sm"
                    : "inline-flex min-h-10 items-center px-3 py-2 text-sm",
                  active
                    ? "bg-muted font-medium text-foreground"
                    : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                )}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
