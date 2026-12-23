"use client";

import { useState, type FormEvent } from "react";
import {
  ApiClientError,
  apiRequest,
  apiRequestNoContent,
  fieldErrorsFromApiError,
} from "@/lib/api/client";
import { collectFieldErrors, parseNonNegativeInteger } from "@/lib/form";
import { formatIdr } from "@/lib/format";
import type { ProductVariantDto } from "@/lib/products/service";
import {
  createVariantSchema,
  updateVariantSchema,
} from "@/lib/variants/schemas";
import { Button } from "@/components/ui/shadcn/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/shadcn/table";
import { CheckboxField } from "@/components/ui/checkbox-field";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { FeedbackAlert } from "@/components/ui/feedback-alert";
import { StatusBadge } from "@/components/ui/status-badge";
import { TextField } from "@/components/ui/text-field";

type VariantFormValues = {
  sku: string;
  size: string;
  colorName: string;
  colorCode: string;
  priceAdjustment: string;
  stockQuantity: string;
  isActive: boolean;
};

const emptyVariantForm: VariantFormValues = {
  sku: "",
  size: "",
  colorName: "",
  colorCode: "",
  priceAdjustment: "0",
  stockQuantity: "0",
  isActive: true,
};

type VariantEditorProps = {
  productId: string;
  basePrice: number;
  initialVariants: ProductVariantDto[];
};

export function VariantEditor({
  productId,
  basePrice,
  initialVariants,
}: VariantEditorProps) {
  const [variants, setVariants] =
    useState<ProductVariantDto[]>(initialVariants);
  const [editingVariantId, setEditingVariantId] = useState<string | null>(null);
  const [values, setValues] = useState<VariantFormValues>(emptyVariantForm);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [variantToArchive, setVariantToArchive] =
    useState<ProductVariantDto | null>(null);
  const [isArchiving, setIsArchiving] = useState(false);

  function resetForm(): void {
    setEditingVariantId(null);
    setValues(emptyVariantForm);
    setFieldErrors({});
  }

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

  function updateValue<K extends keyof VariantFormValues>(
    field: K,
    value: VariantFormValues[K],
  ): void {
    setValues((current) => ({ ...current, [field]: value }));
    clearFieldError(field);
  }

  function startEdit(variant: ProductVariantDto): void {
    setEditingVariantId(variant.id);
    setValues({
      sku: variant.sku,
      size: variant.size,
      colorName: variant.colorName,
      colorCode: variant.colorCode ?? "",
      priceAdjustment: String(variant.priceAdjustment),
      stockQuantity: String(variant.stockQuantity),
      isActive: variant.isActive,
    });
    setFieldErrors({});
    setFormError(null);
    setSuccessMessage(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSubmitting) {
      return;
    }

    setFormError(null);
    setSuccessMessage(null);

    const priceAdjustment = parseNonNegativeInteger(values.priceAdjustment);
    const stockQuantity = parseNonNegativeInteger(values.stockQuantity);
    const payload = {
      sku: values.sku,
      size: values.size,
      colorName: values.colorName,
      colorCode: values.colorCode.trim() ? values.colorCode : null,
      priceAdjustment: priceAdjustment ?? 0,
      stockQuantity: stockQuantity ?? 0,
      isActive: values.isActive,
    };
    const schema = editingVariantId
      ? updateVariantSchema
      : createVariantSchema;
    const parsed = schema.safeParse(payload);
    const errors = collectFieldErrors(parsed.success ? [] : parsed.error.issues);

    if (values.priceAdjustment.trim() === "") {
      errors.priceAdjustment = "Price adjustment is required.";
    } else if (priceAdjustment === null) {
      errors.priceAdjustment = "Enter a whole rupiah amount of 0 or more.";
    }

    if (values.stockQuantity.trim() === "") {
      errors.stockQuantity = "Stock quantity is required.";
    } else if (stockQuantity === null) {
      errors.stockQuantity = "Enter a whole number of 0 or more.";
    }

    setFieldErrors(errors);

    if (!parsed.success || Object.keys(errors).length > 0) {
      return;
    }

    setIsSubmitting(true);

    try {
      const saved = await apiRequest<ProductVariantDto>(
        editingVariantId
          ? `/api/v1/variants/${editingVariantId}`
          : `/api/v1/products/${productId}/variants`,
        {
          method: editingVariantId ? "PATCH" : "POST",
          body: JSON.stringify(parsed.data),
        },
      );

      if (editingVariantId) {
        setVariants((current) =>
          current.map((variant) =>
            variant.id === saved.id ? saved : variant,
          ),
        );
        setSuccessMessage("Variant updated.");
      } else {
        setVariants((current) => [...current, saved]);
        setSuccessMessage("Variant added.");
      }

      resetForm();
    } catch (error) {
      setFieldErrors(fieldErrorsFromApiError(error));
      setFormError(
        error instanceof ApiClientError
          ? error.message
          : "Unable to save the variant right now. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleArchive(): Promise<void> {
    if (!variantToArchive || isArchiving) {
      return;
    }

    setIsArchiving(true);

    try {
      await apiRequestNoContent(`/api/v1/variants/${variantToArchive.id}`, {
        method: "DELETE",
      });
      const archivedId = variantToArchive.id;
      setVariants((current) =>
        current.map((variant) =>
          variant.id === archivedId ? { ...variant, isActive: false } : variant,
        ),
      );
      setSuccessMessage("Variant archived.");
      if (editingVariantId === archivedId) {
        resetForm();
      }
      setVariantToArchive(null);
    } catch (error) {
      setVariantToArchive(null);
      setFormError(
        error instanceof ApiClientError
          ? error.message
          : "Unable to archive the variant right now. Please try again.",
      );
    } finally {
      setIsArchiving(false);
    }
  }

  return (
    <section className="rounded-xl border border-border bg-card p-5 sm:p-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-semibold text-foreground">Variants</h2>
        <p className="text-sm text-muted-foreground">
          Stock is tracked per variant. Final price is the base price (
          {formatIdr(basePrice)}) plus the variant adjustment.
        </p>
      </div>

      <div className="mt-5 space-y-4">
        {successMessage ? (
          <FeedbackAlert tone="success">{successMessage}</FeedbackAlert>
        ) : null}
        {formError ? (
          <FeedbackAlert tone="error">{formError}</FeedbackAlert>
        ) : null}

        <form
          onSubmit={handleSubmit}
          noValidate
          className="rounded-xl border border-border bg-background/50 p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-foreground">
              {editingVariantId ? "Edit variant" : "Add variant"}
            </h3>
            {editingVariantId ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  resetForm();
                  setFormError(null);
                }}
                disabled={isSubmitting}
              >
                Cancel edit
              </Button>
            ) : null}
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <TextField
              id="variant-sku"
              name="sku"
              label="SKU"
              value={values.sku}
              error={fieldErrors.sku}
              disabled={isSubmitting}
              onChange={(event) => updateValue("sku", event.target.value)}
            />
            <TextField
              id="variant-size"
              name="size"
              label="Size"
              value={values.size}
              error={fieldErrors.size}
              disabled={isSubmitting}
              onChange={(event) => updateValue("size", event.target.value)}
            />
            <TextField
              id="variant-color-name"
              name="colorName"
              label="Color name"
              value={values.colorName}
              error={fieldErrors.colorName}
              disabled={isSubmitting}
              onChange={(event) => updateValue("colorName", event.target.value)}
            />
            <TextField
              id="variant-color-code"
              name="colorCode"
              label="Color code"
              placeholder="#D8C3A5"
              hint="Optional 6-digit hex."
              value={values.colorCode}
              error={fieldErrors.colorCode}
              disabled={isSubmitting}
              onChange={(event) => updateValue("colorCode", event.target.value)}
            />
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <TextField
              id="variant-price-adjustment"
              name="priceAdjustment"
              type="text"
              inputMode="numeric"
              label="Price adjustment (IDR)"
              value={values.priceAdjustment}
              error={fieldErrors.priceAdjustment}
              disabled={isSubmitting}
              onChange={(event) =>
                updateValue("priceAdjustment", event.target.value)
              }
            />
            <TextField
              id="variant-stock"
              name="stockQuantity"
              type="text"
              inputMode="numeric"
              label="Stock quantity"
              value={values.stockQuantity}
              error={fieldErrors.stockQuantity}
              disabled={isSubmitting}
              onChange={(event) =>
                updateValue("stockQuantity", event.target.value)
              }
            />
            <div className="sm:col-span-2 xl:col-span-2">
              <CheckboxField
                id="variant-active"
                name="isActive"
                label="Available for selection"
                hint="Archived variants stay listed here but are unavailable to customers."
                checked={values.isActive}
                disabled={isSubmitting}
                onCheckedChange={(checked) =>
                  updateValue("isActive", checked)
                }
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button type="submit" size="sm" disabled={isSubmitting}>
              {isSubmitting
                ? "Saving..."
                : editingVariantId
                  ? "Save variant"
                  : "Add variant"}
            </Button>
          </div>
        </form>

        {variants.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border">
            <EmptyState
              title="No variants yet"
              description="Add at least one variant so customers can choose a size and color."
            />
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-border">
            <Table className="min-w-[760px]">
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead scope="col" className="px-4 py-3">
                    SKU
                  </TableHead>
                  <TableHead scope="col" className="px-4 py-3">
                    Size
                  </TableHead>
                  <TableHead scope="col" className="px-4 py-3">
                    Color
                  </TableHead>
                  <TableHead scope="col" className="px-4 py-3">
                    Price
                  </TableHead>
                  <TableHead scope="col" className="px-4 py-3">
                    Stock
                  </TableHead>
                  <TableHead scope="col" className="px-4 py-3">
                    Status
                  </TableHead>
                  <TableHead scope="col" className="px-4 py-3 text-right">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {variants.map((variant) => (
                  <TableRow key={variant.id} className="align-top">
                    <TableCell className="px-4 py-3 font-medium text-foreground">
                      {variant.sku}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-foreground">
                      {variant.size}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-foreground">
                      <span className="inline-flex items-center gap-2">
                        {variant.colorCode ? (
                          <span
                            aria-hidden="true"
                            className="inline-block h-4 w-4 rounded-full border border-border"
                            style={{ backgroundColor: variant.colorCode }}
                          />
                        ) : null}
                        <span>
                          {variant.colorName}
                          {variant.colorCode ? (
                            <span className="block text-xs text-muted-foreground">
                              {variant.colorCode}
                            </span>
                          ) : null}
                        </span>
                      </span>
                    </TableCell>
                    <TableCell className="px-4 py-3 text-foreground">
                      <span className="block">{formatIdr(variant.finalPrice)}</span>
                      <span className="block text-xs text-muted-foreground">
                        {variant.priceAdjustment === 0
                          ? "No adjustment"
                          : `+ ${formatIdr(variant.priceAdjustment)}`}
                      </span>
                    </TableCell>
                    <TableCell className="px-4 py-3 text-foreground">
                      {variant.stockQuantity}
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <StatusBadge tone={variant.isActive ? "success" : "neutral"}>
                        {variant.isActive ? "Active" : "Archived"}
                      </StatusBadge>
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => startEdit(variant)}
                          disabled={isSubmitting || isArchiving}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => setVariantToArchive(variant)}
                          disabled={
                            !variant.isActive || isSubmitting || isArchiving
                          }
                        >
                          Archive
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={variantToArchive !== null}
        title="Archive variant?"
        description={
          variantToArchive
            ? `Archive ${variantToArchive.sku} (${variantToArchive.size}, ${variantToArchive.colorName}). It will no longer be available for selection and will not restore stock automatically. You can reactivate it by editing the variant.`
            : ""
        }
        confirmLabel="Archive variant"
        isPending={isArchiving}
        onConfirm={() => {
          void handleArchive();
        }}
        onCancel={() => {
          if (!isArchiving) {
            setVariantToArchive(null);
          }
        }}
      />
    </section>
  );
}
