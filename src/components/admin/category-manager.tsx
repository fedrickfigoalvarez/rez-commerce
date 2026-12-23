"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { FeedbackAlert } from "@/components/ui/feedback-alert";
import { StatusBadge } from "@/components/ui/status-badge";
import { TextareaField } from "@/components/ui/textarea-field";
import { TextField } from "@/components/ui/text-field";
import {
  ApiClientError,
  apiCollectionRequest,
  apiRequest,
  apiRequestNoContent,
  fieldErrorsFromApiError,
} from "@/lib/api/client";
import type { PaginationMeta } from "@/lib/api/schemas";
import { createCategorySchema } from "@/lib/categories/schemas";
import type { CategoryDto } from "@/lib/categories/service";
import { collectFieldErrors } from "@/lib/form";
import { formatDateTime } from "@/lib/format";

const PAGE_SIZE = 20;

type CategoryFormValues = {
  name: string;
  slug: string;
  description: string;
};

const emptyForm: CategoryFormValues = {
  name: "",
  slug: "",
  description: "",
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

function CategoryListSkeleton() {
  return (
    <div role="status" aria-live="polite" className="space-y-3 p-4">
      <span className="sr-only">Loading categories...</span>
      {[0, 1, 2, 3].map((index) => (
        <div
          key={index}
          aria-hidden="true"
          className="flex animate-pulse flex-wrap items-center gap-4 rounded-sm border border-border p-3 motion-reduce:animate-none"
        >
          <div className="h-4 w-40 rounded bg-accent-soft" />
          <div className="h-4 w-24 rounded bg-accent-soft" />
          <div className="h-4 w-20 rounded bg-accent-soft" />
        </div>
      ))}
    </div>
  );
}

export function CategoryManager() {
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [values, setValues] = useState<CategoryFormValues>(emptyForm);
  const [isSlugAuto, setIsSlugAuto] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [archiveTarget, setArchiveTarget] = useState<CategoryDto | null>(null);
  const [isArchiving, setIsArchiving] = useState(false);
  const [reactivatingId, setReactivatingId] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadCategories() {
      setIsLoading(true);
      setLoadError(null);

      try {
        const result = await apiCollectionRequest<CategoryDto>(
          `/api/v1/admin/categories?page=${page}&limit=${PAGE_SIZE}`,
          { signal: controller.signal },
        );

        if (!active) {
          return;
        }

        setCategories(result.data);
        setPagination(result.pagination);
      } catch (caughtError) {
        if (!active || controller.signal.aborted) {
          return;
        }

        setCategories([]);
        setPagination(null);
        setLoadError(
          caughtError instanceof ApiClientError
            ? caughtError.message
            : "Unable to load categories right now. Please try again.",
        );
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void loadCategories();

    return () => {
      active = false;
      controller.abort();
    };
  }, [page, reloadKey]);

  function resetForm(): void {
    setEditingId(null);
    setValues(emptyForm);
    setIsSlugAuto(true);
    setFieldErrors({});
    setFormError(null);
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

  function handleNameChange(value: string): void {
    setValues((current) => ({
      ...current,
      name: value,
      slug: !editingId && isSlugAuto ? slugify(value) : current.slug,
    }));
    clearFieldError("name");
    if (!editingId && isSlugAuto) {
      clearFieldError("slug");
    }
  }

  function handleSlugChange(value: string): void {
    setIsSlugAuto(false);
    setValues((current) => ({ ...current, slug: value }));
    clearFieldError("slug");
  }

  function updateDescription(value: string): void {
    setValues((current) => ({ ...current, description: value }));
    clearFieldError("description");
  }

  function startEdit(category: CategoryDto): void {
    setEditingId(category.id);
    setIsSlugAuto(false);
    setValues({
      name: category.name,
      slug: category.slug,
      description: category.description ?? "",
    });
    setFieldErrors({});
    setFormError(null);
    setFeedback(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSubmitting) {
      return;
    }

    setFormError(null);
    setFeedback(null);

    const parsed = createCategorySchema.safeParse({
      name: values.name,
      slug: values.slug,
      description: values.description.trim() ? values.description : null,
    });
    const errors = collectFieldErrors(parsed.success ? [] : parsed.error.issues);
    setFieldErrors(errors);

    if (!parsed.success) {
      return;
    }

    setIsSubmitting(true);

    try {
      await apiRequest<CategoryDto>(
        editingId
          ? `/api/v1/categories/${editingId}`
          : "/api/v1/categories",
        {
          method: editingId ? "PATCH" : "POST",
          body: JSON.stringify(parsed.data),
        },
      );

      setFeedback(editingId ? "Category updated." : "Category created.");
      resetForm();

      if (editingId) {
        setReloadKey((current) => current + 1);
      } else {
        setPage(1);
        setReloadKey((current) => current + 1);
      }
    } catch (error) {
      setFieldErrors(fieldErrorsFromApiError(error));
      setFormError(
        error instanceof ApiClientError
          ? error.message
          : "Unable to save the category right now. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleArchive(): Promise<void> {
    if (!archiveTarget || isArchiving) {
      return;
    }

    setIsArchiving(true);
    setFeedback(null);

    try {
      await apiRequestNoContent(`/api/v1/categories/${archiveTarget.id}`, {
        method: "DELETE",
      });

      if (editingId === archiveTarget.id) {
        resetForm();
      }

      setFeedback(`"${archiveTarget.name}" was archived.`);
      setArchiveTarget(null);
      setReloadKey((current) => current + 1);
    } catch (error) {
      setArchiveTarget(null);
      setFormError(
        error instanceof ApiClientError
          ? error.message
          : "Unable to archive the category right now. Please try again.",
      );
    } finally {
      setIsArchiving(false);
    }
  }

  async function handleReactivate(category: CategoryDto): Promise<void> {
    if (reactivatingId) {
      return;
    }

    setReactivatingId(category.id);
    setFeedback(null);
    setFormError(null);

    try {
      await apiRequest<CategoryDto>(`/api/v1/categories/${category.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: true }),
      });
      setFeedback(`"${category.name}" was reactivated.`);
      setReloadKey((current) => current + 1);
    } catch (error) {
      setFormError(
        error instanceof ApiClientError
          ? error.message
          : "Unable to reactivate the category right now. Please try again.",
      );
    } finally {
      setReactivatingId(null);
    }
  }

  const rowActionsDisabled =
    isSubmitting || isArchiving || reactivatingId !== null || isLoading;

  return (
    <div className="space-y-6">
      {feedback ? <FeedbackAlert tone="success">{feedback}</FeedbackAlert> : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] lg:items-start">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="rounded-sm border border-border bg-surface p-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-foreground">
                {editingId ? "Edit category" : "Create category"}
              </h2>
              <p className="mt-1 text-sm text-muted">
                {editingId
                  ? "Update the category details and save your changes."
                  : "Add a category to organize catalog products."}
              </p>
            </div>
            {editingId ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={resetForm}
                disabled={isSubmitting}
              >
                Cancel edit
              </Button>
            ) : null}
          </div>

          <div className="mt-5 space-y-5">
            {formError ? (
              <FeedbackAlert tone="error">{formError}</FeedbackAlert>
            ) : null}

            <TextField
              id="category-name"
              name="name"
              label="Name"
              value={values.name}
              error={fieldErrors.name}
              disabled={isSubmitting}
              onChange={(event) => handleNameChange(event.target.value)}
            />
            <TextField
              id="category-slug"
              name="slug"
              label="Slug"
              hint="Lowercase letters, numbers, and single hyphens."
              value={values.slug}
              error={fieldErrors.slug}
              disabled={isSubmitting}
              onChange={(event) => handleSlugChange(event.target.value)}
            />
            <TextareaField
              id="category-description"
              name="description"
              label="Description"
              hint="Optional. Maximum 1000 characters."
              value={values.description}
              error={fieldErrors.description}
              disabled={isSubmitting}
              onChange={(event) => updateDescription(event.target.value)}
            />
          </div>

          <div className="mt-5">
            <Button type="submit" disabled={isSubmitting} className="w-full">
              {isSubmitting
                ? "Saving..."
                : editingId
                  ? "Save category"
                  : "Create category"}
            </Button>
          </div>
        </form>

        <section className="overflow-hidden rounded-sm border border-border bg-surface">
          <div className="border-b border-border px-4 py-3">
            <h2 className="text-sm font-semibold text-foreground">
              All categories
            </h2>
            {pagination && !isLoading ? (
              <p className="mt-0.5 text-xs text-muted">
                {pagination.total}{" "}
                {pagination.total === 1 ? "category" : "categories"}
              </p>
            ) : null}
          </div>

          {isLoading ? (
            <CategoryListSkeleton />
          ) : loadError ? (
            <div className="space-y-3 p-4">
              <FeedbackAlert tone="error">{loadError}</FeedbackAlert>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setReloadKey((current) => current + 1)}
              >
                Try again
              </Button>
            </div>
          ) : categories.length === 0 ? (
            <EmptyState
              title="No categories yet"
              description="Create a category using the form to start organizing products."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="bg-background/60 text-xs uppercase tracking-wide text-muted">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Category
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Status
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Updated
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-3 text-right font-medium"
                    >
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {categories.map((category) => (
                    <tr key={category.id} className="align-top">
                      <td className="px-4 py-3">
                        <p className="font-medium text-foreground">
                          {category.name}
                        </p>
                        <p className="text-xs text-muted">{category.slug}</p>
                        {category.description ? (
                          <p className="mt-1 max-w-md text-sm text-muted">
                            {category.description}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge
                          tone={category.isActive ? "success" : "neutral"}
                        >
                          {category.isActive ? "Active" : "Archived"}
                        </StatusBadge>
                      </td>
                      <td className="px-4 py-3 text-muted">
                        {formatDateTime(category.updatedAt)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => startEdit(category)}
                            disabled={rowActionsDisabled}
                          >
                            Edit
                          </Button>
                          {category.isActive ? (
                            <Button
                              variant="danger-outline"
                              size="sm"
                              onClick={() => setArchiveTarget(category)}
                              disabled={rowActionsDisabled}
                            >
                              Archive
                            </Button>
                          ) : (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => {
                                void handleReactivate(category);
                              }}
                              disabled={rowActionsDisabled}
                            >
                              {reactivatingId === category.id
                                ? "Reactivating..."
                                : "Reactivate"}
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {!isLoading && !loadError && pagination && pagination.totalPages > 1 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3">
              <p className="text-sm text-muted">
                Page {pagination.page} of {pagination.totalPages}
              </p>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((current) => current + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </section>
      </div>

      <ConfirmDialog
        open={archiveTarget !== null}
        title="Archive category?"
        description={
          archiveTarget
            ? `"${archiveTarget.name}" will be hidden from public category listings. Existing products stay linked to it. You can reactivate it later.`
            : ""
        }
        confirmLabel="Archive category"
        isPending={isArchiving}
        onConfirm={() => {
          void handleArchive();
        }}
        onCancel={() => {
          if (!isArchiving) {
            setArchiveTarget(null);
          }
        }}
      />
    </div>
  );
}
