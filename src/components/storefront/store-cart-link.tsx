import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/shadcn/button";

export function StoreCartLink() {
  return (
    <Button asChild variant="ghost" size="icon" className="size-10 rounded-full">
      <Link href="/cart" aria-label="Shopping cart" title="Shopping cart">
        <ShoppingBag className="size-4" aria-hidden="true" />
      </Link>
    </Button>
  );
}
