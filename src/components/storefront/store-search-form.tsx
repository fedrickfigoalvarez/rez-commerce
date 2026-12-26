"use client";

import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { Search } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/shadcn/button";
import { Input } from "@/components/ui/shadcn/input";

type StoreSearchFormProps = {
  id: string;
  className?: string;
  onSubmitted?: () => void;
};

export function StoreSearchForm({
  id,
  className,
  onSubmitted,
}: StoreSearchFormProps) {
  const router = useRouter();

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);
    const query = String(formData.get("q") ?? "").trim();
    const search = new URLSearchParams();

    if (query) {
      search.set("q", query);
    }

    const queryString = search.toString();
    onSubmitted?.();
    router.push(queryString ? `/products?${queryString}` : "/products");
  }

  return (
    <form
      role="search"
      action="/products"
      method="get"
      onSubmit={handleSubmit}
      className={cn("relative", className)}
    >
      <label htmlFor={id} className="sr-only">
        Search products
      </label>
      <Input
        id={id}
        name="q"
        type="search"
        placeholder="Search products"
        autoComplete="off"
        className="h-10 rounded-full pl-4 pr-11"
      />
      <Button
        type="submit"
        variant="ghost"
        size="icon"
        aria-label="Submit search"
        className="absolute right-0.5 top-0.5 size-9 rounded-full"
      >
        <Search className="size-4" aria-hidden="true" />
      </Button>
    </form>
  );
}
