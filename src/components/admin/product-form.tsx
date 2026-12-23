"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { CategoryDto } from "@/lib/categories/service";
import {
  ApiClientError,
  apiRequest,
  fieldErrorsFromApiError,
} from "@/lib/api/client";
import { collectFieldErrors, parseNonNegativeInteger } from "@/lib/form";
import { formatIdr } from "@/lib/format";
import { createProductSchema } from "@/lib/products/schemas";
import type { ProductDetailDto } from "@/lib/products/service";
import { Button, buttonClassName } from "@/components/ui/button";
import { FeedbackAlert } from "@/components/ui/feedback-alert";
import { SelectField } from "@/components/ui/select-field";
import { TextareaField } from "@/components/ui/textarea-field";
import { TextField } from "@/components/ui/text-field";

type ProductFormValues = {
  name: string;
  slug: string;
  categoryId: string;
  description: string;
  basePrice: string;
  status: ProductDetailDto["status"];
};

type ProductFormProps = {
  mode: "create" | "edit";
  categories: CategoryDto[];
  initialProduct?: ProductDetailDto;
  initialSuccessMessage?: string | null;
  onSaved?: (product: ProductDetailDto) => void;
};

function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

function getInitialValues(
  mode: "create" | "edit",
  product?: ProductDetailDto,
): ProductFormValues {
  if (mode === "edit" && product) {
    return {
      name: product.name,
      slug: product.slug,
      categoryId: product.categoryId,
      description: product.description ?? "",
      basePrice: String(product.basePrice),
      status: product.status,
    };
  }

  return {
    name: "",
    slug: "",
    categoryId: "",
    description: "",
    basePrice: "",
    status: "draft",
  };
}

export function ProductForm({
  mode,
  categories,
  initialProduct,
  initialSuccessMessage = null,
  onSaved,
}: ProductFormProps) {
  const router = useRouter();
  const [values, setValues] = useState<ProductFormValues>(() =>
    getInitialValues(mode, initialProduct),
  );
  const [isSlugAuto, setIsSlugAuto] = useState(mode === "create");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(
    initialSuccessMessage,
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  function clearFieldError(field: string): void {
    setFieldErrors((current) => {
      if (!current[field]) {
        return current;
      }

      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  function handleNameChange(value: string): void {
    setValues((current) => ({
      ...current,
      name: value,
      slug: isSlugAuto ? slugify(value) : current.slug,
    }));
    clearFieldError("name");
    if (isSlugAuto) {
      clearFieldError("slug");
    }
  }

  function handleSlugChange(value: string): void {
    setIsSlugAuto(false);
    setValues((current) => ({ ...current, slug: value }));
    clearFieldError("slug");
  }

  function updateValue<K extends keyof ProductFormValues>(
    field: K,
    value: ProductFormValues[K],
  ): void {
    setValues((current) => ({ ...current, [field]: value }));
    clearFieldError(field);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSubmitting) {
      return;
    }

    setFormError(null);
    setSuccessMessage(null);

    const basePrice = parseNonNegativeInteger(values.basePrice);
    const candidate = {
      categoryId: values.categoryId,
      name: values.name,
      slug: values.slug,
      description: values.description.trim() ? values.description : null,
      basePrice: basePrice ?? 0,
      status: values.status,
    };
    const parsed = createProductSchema.safeParse(candidate);
    const errors = collectFieldErrors(parsed.success ? [] : parsed.error.issues);

    if (values.basePrice.trim() === "") {
      errors.basePrice = "Base price is required.";
    } else if (basePrice === null) {
      errors.basePrice = "Enter a whole rupiah amount of 0 or more.";
    }

    setFieldErrors(errors);

    if (!parsed.success || Object.keys(errors).length > 0) {
      return;
    }

    setIsSubmitting(true);

    try {
      const endpoint =
        mode === "create"
          ? "/api/v1/products"
          : `/api/v1/products/${initialProduct?.id ?? ""}`;
      const saved = await apiRequest<ProductDetailDto>(endpoint, {
        method: mode === "create" ? "POST" : "PATCH",
        body: JSON.stringify(parsed.data),
      });

      if (mode === "create") {
        router.push(`/admin/products/${saved.id}/edit?created=1`);
        router.refresh();
        return;
      }

      onSaved?.(saved);
      setSuccessMessage("Product saved.");
      setValues(getInitialValues("edit", saved));
    } catch (error) {
      setFieldErrors(fieldErrorsFromApiError(error));
      setFormError(
        error instanceof ApiClientError
          ? error.message
          : "Unable to save the product right now. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  const effectiveBasePrice = parseNonNegativeInteger(values.basePrice);

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-sm border border-border bg-surface p-5 sm:p-6"
    >
      <div className="space-y-5">
        <div>
          <h2 className="text-base font-semibold text-foreground">
            Product information
          </h2>
          <p className="mt-1 text-sm text-muted">
            Fields marked as required must be completed before saving.
          </p>
        </div>

        {successMessage ? (
          <FeedbackAlert tone="success">{successMessage}</FeedbackAlert>
        ) : null}
        {formError ? (
          <FeedbackAlert tone="error">{formError}</FeedbackAlert>
        ) : null}
        {categories.length === 0 ? (
          <FeedbackAlert tone="info">
            No categories are available yet.{" "}
            <Link
              href="/admin/categories"
              className="font-medium underline underline-offset-4"
            >
              Create a category
            </Link>{" "}
            before saving a product.
          </FeedbackAlert>
        ) : null}

        <div className="grid gap-5 md:grid-cols-2">
          <TextField
            id="product-name"
            name="name"
            label="Name"
            value={values.name}
            error={fieldErrors.name}
            disabled={isSubmitting}
            onChange={(event) => handleNameChange(event.target.value)}
          />
          <TextField
            id="product-slug"
            name="slug"
            label="Slug"
            hint="Lowercase letters, numbers, and single hyphens."
            value={values.slug}
            error={fieldErrors.slug}
            disabled={isSubmitting}
            onChange={(event) => handleSlugChange(event.target.value)}
          />
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <SelectField
            id="product-category"
            name="categoryId"
            label="Category"
            value={values.categoryId}
            error={fieldErrors.categoryId}
            disabled={isSubmitting}
            onChange={(event) => updateValue("categoryId", event.target.value)}
          >
            <option value="">Select a category</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
                {category.isActive ? "" : " (inactive)"}
              </option>
            ))}
          </SelectField>

          <SelectField
            id="product-status"
            name="status"
            label="Publication status"
            hint="Draft is hidden. Active is shown in the storefront. Archived is kept for records."
            value={values.status}
            error={fieldErrors.status}
            disabled={isSubmitting}
            onChange={(event) =>
              updateValue("status", event.target.value as ProductFormValues["status"])
            }
          >
            <option value="draft">Draft</option>
            <option value="active">Active</option>
            <option value="archived">Archived</option>
          </SelectField>
        </div>

        <div className="max-w-sm">
          <TextField
            id="product-base-price"
            name="basePrice"
            type="text"
            inputMode="numeric"
            label="Base price (IDR)"
            hint={
              effectiveBasePrice !== null
                ? `Preview: ${formatIdr(effectiveBasePrice)}`
                : "Whole rupiah amount, for example 249000."
            }
            value={values.basePrice}
            error={fieldErrors.basePrice}
            disabled={isSubmitting}
            onChange={(event) => updateValue("basePrice", event.target.value)}
          />
        </div>

        <TextareaField
          id="product-description"
          name="description"
          label="Description"
          hint="Optional. Maximum 5000 characters."
          value={values.description}
          error={fieldErrors.description}
          disabled={isSubmitting}
          onChange={(event) => updateValue("description", event.target.value)}
        />
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-border pt-5">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting
            ? mode === "create"
              ? "Creating..."
              : "Saving..."
            : mode === "create"
              ? "Create product"
              : "Save changes"}
        </Button>
        <Link
          href="/admin/products"
          className={buttonClassName("secondary")}
        >
          Cancel
        </Link>
      </div>
    </form>
  );
}
