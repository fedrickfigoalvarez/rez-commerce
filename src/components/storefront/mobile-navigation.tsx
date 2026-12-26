"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { StoreNav } from "@/components/storefront/store-nav";
import { StoreSearchForm } from "@/components/storefront/store-search-form";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { Button } from "@/components/ui/shadcn/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/shadcn/sheet";

function MobileNavigationSheet() {
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Open navigation menu"
          className="size-10 rounded-full md:hidden"
        >
          <Menu className="size-5" aria-hidden="true" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-80 max-w-[88vw]">
        <SheetHeader className="border-b border-border p-4 text-left">
          <SheetTitle className="font-display text-base font-semibold uppercase tracking-[0.18em]">
            Rez Commerce
          </SheetTitle>
          <SheetDescription>Browse the storefront.</SheetDescription>
        </SheetHeader>
        <div className="flex flex-1 flex-col gap-6 overflow-y-auto p-4">
          <StoreSearchForm
            id="mobile-store-search"
            onSubmitted={() => setOpen(false)}
          />
          <StoreNav
            orientation="vertical"
            onNavigate={() => setOpen(false)}
          />
          <div className="mt-auto flex items-center justify-between border-t border-border pt-4">
            <span className="text-sm text-muted-foreground">Color theme</span>
            <ThemeToggle />
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function MobileNavigation() {
  const pathname = usePathname();

  return <MobileNavigationSheet key={pathname} />;
}
