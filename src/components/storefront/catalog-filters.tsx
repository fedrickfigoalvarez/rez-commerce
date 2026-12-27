"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { SlidersHorizontal } from "lucide-react";
import { CatalogSortSelect } from "@/components/storefront/catalog-sort";
import { FeedbackAlert } from "@/components/ui/feedback-alert";
import { Badge } from "@/components/ui/shadcn/badge";
import { Button } from "@/components/ui/shadcn/button";
import { Input } from "@/components/ui/shadcn/input";
import { Label } from "@/components/ui/shadcn/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/shadcn/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/shadcn/sheet";
import type { CategoryDto } from "@/lib/categories/service";
import {
  MAX_PRODUCT_PRICE,
  MAX_PRODUCT_SEARCH_LENGTH,
  MAX_VARIANT_FILTER_LENGTH,
} from "@/lib/products/schemas";
import {
  buildCatalogHref,
  CATALOG_ALL_CATEGORIES,
  countActiveCatalogFilters,
  getBlankCatalogFilterFormValues,
  getCatalogFilterFormValues,
  getCatalogSortValue,
  parseCatalogFilterForm,
  type CatalogFilterErrorField,
  type CatalogFilterFormValues,
  type CatalogQueryState,
} from "@/lib/storefront/catalog-params";

type FilterFormError = {
  message: string;
  field?: CatalogFilterErrorField;
};

type UpdateFilterField = <K extends keyof CatalogFilterFormValues>(
  field: K,
  value: CatalogFilterFormValues[K],
) => void;

type CatalogFiltersPanelProps = {
  categories: CategoryDto[];
  categoriesUnavailable: boolean;
  query: CatalogQueryState;
};

type CatalogFilterFieldsProps = {
  idPrefix: string;
  categories: CategoryDto[];
  categoriesUnavailable: boolean;
  values: CatalogFilterFormValues;
  error: FilterFormError | null;
  isPending: boolean;
  onChange: UpdateFilterField;
};

function CatalogFilterFields({
  idPrefix,
  categories,
  categoriesUnavailable,
  values,
  error,
  isPending,
  onChange,
}: CatalogFilterFieldsProps) {
  const hasSelectedCategoryOption = categories.some(
    (category) => category.slug === values.category,
  );
  const showSelectedCategoryFallback =
    values.category !== CATALOG_ALL_CATEGORIES && !hasSelectedCategoryOption;

  return (
    <div className="space-y-5">
      {error ? <FeedbackAlert tone="error">{error.message}</FeedbackAlert> : null}
      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-search`}>Search</Label>
        <Input
          id={`${idPrefix}-search`}
          name="q"
          type="search"
          maxLength={MAX_PRODUCT_SEARCH_LENGTH}
          value={values.q}
          disabled={isPending}
          aria-invalid={error?.field === "q"}
          onChange={(event) => onChange("q", event.target.value)}
          placeholder="Search products"
          autoComplete="off"
          className="h-10"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-category`}>Category</Label>
        <Select
          value={values.category}
          onValueChange={(value) => onChange("category", value)}
          disabled={isPending || categoriesUnavailable}
        >
          <SelectTrigger
            id={`${idPrefix}-category`}
            className="h-10 w-full rounded-lg bg-card"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={CATALOG_ALL_CATEGORIES}>
              {categoriesUnavailable ? "Unavailable" : "All categories"}
            </SelectItem>
            {categories.map((category) => (
              <SelectItem key={category.id} value={category.slug}>
                {category.name}
              </SelectItem>
            ))}
            {showSelectedCategoryFallback ? (
              <SelectItem value={values.category}>{values.category}</SelectItem>
            ) : null}
          </SelectContent>
        </Select>
        {categoriesUnavailable ? (
          <p className="text-xs text-muted-foreground">
            Category filter is unavailable right now.
          </p>
        ) : null}
      </div>
      <fieldset className="min-w-0 space-y-2">
        <legend className="text-sm font-medium text-foreground">
          Price (IDR)
        </legend>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label
              htmlFor={`${idPrefix}-min-price`}
              className="text-xs font-normal text-muted-foreground"
            >
              Minimum
            </Label>
            <Input
              id={`${idPrefix}-min-price`}
              name="minPrice"
              type="number"
              min={0}
              max={MAX_PRODUCT_PRICE}
              step={1}
              inputMode="numeric"
              placeholder="0"
              value={values.minPrice}
              disabled={isPending}
              aria-invalid={error?.field === "minPrice"}
              onChange={(event) => onChange("minPrice", event.target.value)}
              className="h-10"
            />
          </div>
          <div className="space-y-1.5">
            <Label
              htmlFor={`${idPrefix}-max-price`}
              className="text-xs font-normal text-muted-foreground"
            >
              Maximum
            </Label>
            <Input
              id={`${idPrefix}-max-price`}
              name="maxPrice"
              type="number"
              min={0}
              max={MAX_PRODUCT_PRICE}
              step={1}
              inputMode="numeric"
              placeholder="Any"
              value={values.maxPrice}
              disabled={isPending}
              aria-invalid={error?.field === "maxPrice"}
              onChange={(event) => onChange("maxPrice", event.target.value)}
              className="h-10"
            />
          </div>
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-size`}>Size</Label>
          <Input
            id={`${idPrefix}-size`}
            name="size"
            type="text"
            maxLength={MAX_VARIANT_FILTER_LENGTH}
            value={values.size}
            disabled={isPending}
            aria-invalid={error?.field === "size"}
            onChange={(event) => onChange("size", event.target.value)}
            placeholder="e.g. M"
            autoComplete="off"
            className="h-10"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-color`}>Color</Label>
          <Input
            id={`${idPrefix}-color`}
            name="color"
            type="text"
            maxLength={MAX_VARIANT_FILTER_LENGTH}
            value={values.color}
            disabled={isPending}
            aria-invalid={error?.field === "color"}
            onChange={(event) => onChange("color", event.target.value)}
            placeholder="e.g. Black"
            autoComplete="off"
            className="h-10"
          />
        </div>
      </div>
    </div>
  );
}

function useCatalogFilterForm(
  query: CatalogQueryState,
  onNavigate?: () => void,
) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [values, setValues] = useState<CatalogFilterFormValues>(() =>
    getCatalogFilterFormValues(query),
  );
  const [error, setError] = useState<FilterFormError | null>(null);

  function updateField<K extends keyof CatalogFilterFormValues>(
    field: K,
    value: CatalogFilterFormValues[K],
  ): void {
    setValues((current) => ({ ...current, [field]: value }));

    if (error) {
      setError(null);
    }
  }

  function navigate(href: string): void {
    onNavigate?.();
    startTransition(() => {
      router.push(href);
    });
  }

  function applyFilters(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();

    const result = parseCatalogFilterForm(values);

    if (!result.success) {
      setError({ message: result.message, field: result.field });
      return;
    }

    setError(null);
    navigate(buildCatalogHref({ ...result.filters, limit: query.limit }));
  }

  function clearFilters(): void {
    const sort = getCatalogSortValue(query.sortBy, query.order);

    setValues(getBlankCatalogFilterFormValues(sort));
    setError(null);
    navigate(
      buildCatalogHref({
        sortBy: query.sortBy,
        order: query.order,
        limit: query.limit,
      }),
    );
  }

  return {
    values,
    error,
    isPending,
    updateField,
    applyFilters,
    clearFilters,
  };
}

export function CatalogFiltersSidebar({
  categories,
  categoriesUnavailable,
  query,
}: CatalogFiltersPanelProps) {
  const activeCount = countActiveCatalogFilters(query);
  const {
    values,
    error,
    isPending,
    updateField,
    applyFilters,
    clearFilters,
  } = useCatalogFilterForm(query);

  return (
    <form
      noValidate
      onSubmit={applyFilters}
      className="space-y-5 rounded-xl border border-border bg-card p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          Filters
        </h2>
        {activeCount > 0 ? (
          <span className="text-xs text-muted-foreground">
            {activeCount} active
          </span>
        ) : null}
      </div>
      <CatalogFilterFields
        idPrefix="catalog-filters"
        categories={categories}
        categoriesUnavailable={categoriesUnavailable}
        values={values}
        error={error}
        isPending={isPending}
        onChange={updateField}
      />
      <div className="flex flex-col gap-2">
        <Button
          type="submit"
          disabled={isPending}
          className="min-h-11 w-full rounded-sm"
        >
          {isPending ? "Applying..." : "Apply filters"}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={isPending}
          onClick={clearFilters}
          className="min-h-11 w-full rounded-sm bg-card"
        >
          Clear filters
        </Button>
      </div>
    </form>
  );
}

export function CatalogMobileFilters({
  categories,
  categoriesUnavailable,
  query,
}: CatalogFiltersPanelProps) {
  const [open, setOpen] = useState(false);
  const activeCount = countActiveCatalogFilters(query);
  const {
    values,
    error,
    isPending,
    updateField,
    applyFilters,
    clearFilters,
  } = useCatalogFilterForm(query, () => setOpen(false));

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="min-h-11 rounded-sm bg-card px-4"
        >
          <SlidersHorizontal className="size-4" aria-hidden="true" />
          Filters
          {activeCount > 0 ? (
            <Badge variant="secondary">{activeCount}</Badge>
          ) : null}
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-80 max-w-[88vw]">
        <SheetHeader className="border-b border-border p-4 text-left">
          <SheetTitle>Filters</SheetTitle>
          <SheetDescription>Refine the catalog results.</SheetDescription>
        </SheetHeader>
        <form
          noValidate
          onSubmit={applyFilters}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="flex-1 space-y-6 overflow-y-auto p-4">
            <CatalogFilterFields
              idPrefix="catalog-mobile-filters"
              categories={categories}
              categoriesUnavailable={categoriesUnavailable}
              values={values}
              error={error}
              isPending={isPending}
              onChange={updateField}
            />
            <div className="space-y-2 border-t border-border pt-4">
              <Label
                htmlFor="catalog-mobile-sort"
                className="text-sm font-medium text-foreground"
              >
                Sort by
              </Label>
              <CatalogSortSelect
                id="catalog-mobile-sort"
                value={values.sort}
                onValueChange={(value) => updateField("sort", value)}
                disabled={isPending}
                triggerClassName="w-full"
              />
            </div>
          </div>
          <SheetFooter className="border-t border-border p-4">
            <Button
              type="submit"
              disabled={isPending}
              className="min-h-11 w-full rounded-sm"
            >
              {isPending ? "Applying..." : "Apply filters"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={clearFilters}
              className="min-h-11 w-full rounded-sm bg-card"
            >
              Clear filters
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
