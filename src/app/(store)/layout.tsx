import type { ReactNode } from "react";
import { StoreFooter } from "@/components/storefront/store-footer";
import { StoreHeader } from "@/components/storefront/store-header";

export default function StoreLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col bg-background text-foreground">
      <StoreHeader />
      <div className="flex flex-1 flex-col">{children}</div>
      <StoreFooter />
    </div>
  );
}
