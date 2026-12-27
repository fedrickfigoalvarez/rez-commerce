"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { cn } from "cn";
import { Label } from "@/components/ui/shadcn/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/shadcn/select";
import {
  buildCatalogHref,
  catalogSortOptions,
  getCatalogSortParams,
  getCatalogSortValue,
  type CatalogQueryState,
  type CatalogSortValue,
} from "@/lib/storefront/catalog-params";

type CatalogSortSelectProps = {
  id: string;
  value: CatalogSortValue;
  onValueChange: (value: CatalogSortValue) => void;
  disabled?: boolean;
  triggerClassName?: string;
};

export function CatalogSortSelect({
  id,
  value,
  onValueChange,
  disabled = false,
  triggerClassName,
}: CatalogSortSelectProps) {
  function handleValueChange(nextValue: string): void {
    const option = catalogSortOptions.find(
      (candidate) => candidate.value === nextValue,
    );

    if (option) {
      onValueChange(option.value);
    }
  }

  return (
    <Select value={value} onValueChange={handleValueChange} disabled={disabled}>
      <SelectTrigger
        id={id}
        className={cn("h-10 w-44 rounded-lg bg-card", triggerClassName)}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {catalogSortOptions.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

type CatalogSortProps = {
  query: CatalogQueryState;
  id?: string;
  className?: string;
};

export function CatalogSort({
  query,
  id = "catalog-sort",
  className,
}: CatalogSortProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const currentValue = getCatalogSortValue(query.sortBy, query.order);

  function handleSortChange(nextValue: CatalogSortValue): void {
    if (nextValue === currentValue) {
      return;
    }

    const { sortBy, order } = getCatalogSortParams(nextValue);
    const href = buildCatalogHref({ ...query, sortBy, order, page: 1 });

    startTransition(() => {
      router.push(href, { scroll: false });
    });
  }

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <Label
        htmlFor={id}
        className="shrink-0 text-sm text-muted-foreground"
      >
        Sort by
      </Label>
      <CatalogSortSelect
        id={id}
        value={currentValue}
        onValueChange={handleSortChange}
        disabled={isPending}
      />
    </div>
  );
}
