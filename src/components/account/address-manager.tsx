"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/shadcn/button";
import { Skeleton } from "@/components/ui/shadcn/skeleton";
import { CheckboxField } from "@/components/ui/checkbox-field";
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
import {
  createAddressSchema,
  updateAddressSchema,
} from "@/lib/addresses/schemas";
import type { AddressDto } from "@/lib/addresses/service";
import { collectFieldErrors } from "@/lib/form";

const PAGE_SIZE = 20;

type AddressFormValues = {
  recipientName: string;
  phoneNumber: string;
  addressLine: string;
  city: string;
  province: string;
  postalCode: string;
  notes: string;
  isDefault: boolean;
};

const emptyForm: AddressFormValues = {
  recipientName: "",
  phoneNumber: "",
  addressLine: "",
  city: "",
  province: "",
  postalCode: "",
  notes: "",
  isDefault: false,
};

function getReadableError(error: unknown, fallback: string): string {
  if (error instanceof ApiClientError && error.code !== "UNAUTHENTICATED") {
    return error.message;
  }

  return fallback;
}

function AddressListSkeleton() {
  return (
    <div role="status" aria-live="polite" className="space-y-3">
      <span className="sr-only">Loading addresses...</span>
      {[0, 1].map((index) => (
        <div
          key={index}
          aria-hidden="true"
          className="space-y-3 rounded-xl border border-border bg-card p-5"
        >
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-4 w-64 max-w-full" />
          <Skeleton className="h-9 w-48" />
        </div>
      ))}
    </div>
  );
}

export function AddressManager() {
  const [addresses, setAddresses] = useState<AddressDto[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [values, setValues] = useState<AddressFormValues>(emptyForm);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [defaultingId, setDefaultingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AddressDto | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadAddresses() {
      setIsLoading(true);
      setLoadError(null);

      try {
        const result = await apiCollectionRequest<AddressDto>(
          `/api/v1/addresses?page=${page}&limit=${PAGE_SIZE}`,
          { signal: controller.signal, cache: "no-store" },
        );

        if (!active) {
          return;
        }

        setAddresses(result.data);
        setPagination(result.pagination);
      } catch (caughtError) {
        if (!active || controller.signal.aborted) {
          return;
        }

        setAddresses([]);
        setPagination(null);
        setLoadError(
          getReadableError(
            caughtError,
            "Unable to load your addresses right now. Please try again.",
          ),
        );
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void loadAddresses();

    return () => {
      active = false;
      controller.abort();
    };
  }, [page, reloadKey]);

  const isRowBusy =
    isSubmitting || isDeleting || defaultingId !== null;
  const isFirstAddress =
    editingId === null &&
    !isLoading &&
    loadError === null &&
    pagination !== null &&
    pagination.total === 0;

  function handleMutationError(caughtError: unknown, fallback: string) {
    if (
      caughtError instanceof ApiClientError &&
      caughtError.code === "UNAUTHENTICATED"
    ) {
      setAddresses([]);
      setPagination(null);
      setLoadError(
        "Your session has expired. Refresh the page and sign in again.",
      );
      return;
    }

    setActionError(getReadableError(caughtError, fallback));
  }

  function openCreateForm() {
    setEditingId(null);
    setValues({
      ...emptyForm,
      isDefault: pagination?.total === 0,
    });
    setFieldErrors({});
    setFormError(null);
    setFeedback(null);
    setActionError(null);
    setIsFormOpen(true);
  }

  function openEditForm(address: AddressDto) {
    setEditingId(address.id);
    setValues({
      recipientName: address.recipientName,
      phoneNumber: address.phoneNumber,
      addressLine: address.addressLine,
      city: address.city,
      province: address.province,
      postalCode: address.postalCode,
      notes: address.notes ?? "",
      isDefault: address.isDefault,
    });
    setFieldErrors({});
    setFormError(null);
    setFeedback(null);
    setActionError(null);
    setIsFormOpen(true);
  }

  function closeForm() {
    if (isSubmitting) {
      return;
    }

    setIsFormOpen(false);
    setEditingId(null);
    setValues(emptyForm);
    setFieldErrors({});
    setFormError(null);
  }

  function updateField<K extends keyof AddressFormValues>(
    field: K,
    value: AddressFormValues[K],
  ) {
    setValues((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => {
      if (!current[field]) {
        return current;
      }

      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSubmitting) {
      return;
    }

    setFormError(null);
    setFeedback(null);
    setActionError(null);

    const payload = {
      recipientName: values.recipientName,
      phoneNumber: values.phoneNumber,
      addressLine: values.addressLine,
      city: values.city,
      province: values.province,
      postalCode: values.postalCode,
      notes: values.notes.trim() === "" ? null : values.notes,
      isDefault: isFirstAddress ? true : values.isDefault,
    };
    const schema = editingId ? updateAddressSchema : createAddressSchema;
    const parsed = schema.safeParse(payload);

    if (!parsed.success) {
      setFieldErrors(collectFieldErrors(parsed.error.issues));
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const url = editingId
        ? `/api/v1/addresses/${encodeURIComponent(editingId)}`
        : "/api/v1/addresses";

      await apiRequest<AddressDto>(url, {
        method: editingId ? "PATCH" : "POST",
        body: JSON.stringify(parsed.data),
      });

      setFeedback(editingId ? "Address updated." : "Address added.");
      setIsFormOpen(false);
      setEditingId(null);
      setValues(emptyForm);
      setFieldErrors({});
      setFormError(null);
      setReloadKey((current) => current + 1);
    } catch (caughtError) {
      const apiFieldErrors = fieldErrorsFromApiError(caughtError);

      if (Object.keys(apiFieldErrors).length > 0) {
        setFieldErrors(apiFieldErrors);
      }

      if (
        caughtError instanceof ApiClientError &&
        caughtError.code === "UNAUTHENTICATED"
      ) {
        setFormError("Your session has expired. Refresh the page and sign in again.");
      } else {
        setFormError(
          getReadableError(
            caughtError,
            "Your address could not be saved. Please try again.",
          ),
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleSetDefault(address: AddressDto) {
    if (isRowBusy) {
      return;
    }

    setDefaultingId(address.id);
    setFeedback(null);
    setActionError(null);

    try {
      await apiRequest<AddressDto>(
        `/api/v1/addresses/${encodeURIComponent(address.id)}`,
        {
          method: "PATCH",
          body: JSON.stringify({ isDefault: true }),
        },
      );

      setFeedback("Default address updated.");

      if (page !== 1) {
        setPage(1);
      } else {
        setReloadKey((current) => current + 1);
      }
    } catch (caughtError) {
      handleMutationError(
        caughtError,
        "Unable to update the default address. Please try again.",
      );
    } finally {
      setDefaultingId(null);
    }
  }

  async function handleDelete() {
    if (!deleteTarget || isDeleting) {
      return;
    }

    const target = deleteTarget;
    setIsDeleting(true);
    setFeedback(null);
    setActionError(null);

    try {
      await apiRequestNoContent(
        `/api/v1/addresses/${encodeURIComponent(target.id)}`,
        { method: "DELETE" },
      );

      if (editingId === target.id) {
        setIsFormOpen(false);
        setEditingId(null);
        setValues(emptyForm);
        setFieldErrors({});
        setFormError(null);
      }

      setFeedback("Address deleted.");

      if (addresses.length === 1 && page > 1) {
        setPage((current) => current - 1);
      } else {
        setReloadKey((current) => current + 1);
      }
    } catch (caughtError) {
      handleMutationError(
        caughtError,
        "Your address could not be deleted. Please try again.",
      );
    } finally {
      setIsDeleting(false);
      setDeleteTarget(null);
    }
  }

  const checkboxChecked = isFirstAddress ? true : values.isDefault;
  const defaultCheckboxDisabled =
    isSubmitting ||
    isFirstAddress ||
    (editingId !== null && values.isDefault);
  const defaultHint = isFirstAddress
    ? "Your first address is automatically set as the default."
    : editingId !== null && values.isDefault
      ? "This is your default address. Set another address as default to change it."
      : "Use this address by default at checkout.";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-foreground">
            Saved addresses
          </h2>
          {pagination && !isLoading ? (
            <p className="mt-0.5 text-xs text-muted-foreground">
              {pagination.total}{" "}
              {pagination.total === 1 ? "address" : "addresses"}
            </p>
          ) : null}
        </div>
        {!isFormOpen ? (
          <Button
            type="button"
            onClick={openCreateForm}
            className="min-h-11 rounded-sm px-4"
          >
            Add address
          </Button>
        ) : null}
      </div>

      {actionError ? (
        <FeedbackAlert tone="error">{actionError}</FeedbackAlert>
      ) : null}
      {feedback ? (
        <FeedbackAlert tone="success">{feedback}</FeedbackAlert>
      ) : null}

      {isFormOpen ? (
        <form
          onSubmit={handleSubmit}
          noValidate
          aria-labelledby="address-form-title"
          className="space-y-4 rounded-xl border border-border bg-card p-5 sm:p-6"
        >
          <div>
            <h2
              id="address-form-title"
              className="text-base font-semibold text-foreground"
            >
              {editingId ? "Edit address" : "Add address"}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {editingId
                ? "Update the details for this shipping address."
                : "Add a shipping address to your account."}
            </p>
          </div>

          {formError ? <FeedbackAlert tone="error">{formError}</FeedbackAlert> : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="address-recipient-name"
              name="recipientName"
              label="Recipient name"
              autoComplete="name"
              maxLength={120}
              value={values.recipientName}
              onChange={(event) =>
                updateField("recipientName", event.target.value)
              }
              error={fieldErrors.recipientName}
              disabled={isSubmitting}
            />
            <TextField
              id="address-phone-number"
              name="phoneNumber"
              label="Phone number"
              type="tel"
              autoComplete="tel"
              maxLength={30}
              value={values.phoneNumber}
              onChange={(event) =>
                updateField("phoneNumber", event.target.value)
              }
              error={fieldErrors.phoneNumber}
              disabled={isSubmitting}
            />
          </div>

          <TextField
            id="address-line"
            name="addressLine"
            label="Address line"
            autoComplete="street-address"
            maxLength={255}
            value={values.addressLine}
            onChange={(event) => updateField("addressLine", event.target.value)}
            error={fieldErrors.addressLine}
            disabled={isSubmitting}
          />

          <div className="grid gap-4 sm:grid-cols-3">
            <TextField
              id="address-city"
              name="city"
              label="City"
              autoComplete="address-level2"
              maxLength={100}
              value={values.city}
              onChange={(event) => updateField("city", event.target.value)}
              error={fieldErrors.city}
              disabled={isSubmitting}
            />
            <TextField
              id="address-province"
              name="province"
              label="Province"
              autoComplete="address-level1"
              maxLength={100}
              value={values.province}
              onChange={(event) => updateField("province", event.target.value)}
              error={fieldErrors.province}
              disabled={isSubmitting}
            />
            <TextField
              id="address-postal-code"
              name="postalCode"
              label="Postal code"
              autoComplete="postal-code"
              maxLength={12}
              value={values.postalCode}
              onChange={(event) =>
                updateField("postalCode", event.target.value)
              }
              error={fieldErrors.postalCode}
              disabled={isSubmitting}
            />
          </div>

          <TextareaField
            id="address-notes"
            name="notes"
            label="Notes (optional)"
            maxLength={500}
            rows={3}
            value={values.notes}
            onChange={(event) => updateField("notes", event.target.value)}
            error={fieldErrors.notes}
            disabled={isSubmitting}
            placeholder="Delivery instructions, landmark, or access details."
          />

          <CheckboxField
            id="address-is-default"
            name="isDefault"
            label="Set as default address"
            hint={defaultHint}
            checked={checkboxChecked}
            disabled={defaultCheckboxDisabled}
            onCheckedChange={(checked) => updateField("isDefault", checked)}
          />

          <div className="flex flex-wrap gap-2 pt-1">
            <Button
              type="submit"
              disabled={isSubmitting}
              aria-busy={isSubmitting}
              className="min-h-11 rounded-sm px-5"
            >
              {isSubmitting
                ? "Saving..."
                : editingId
                  ? "Save address"
                  : "Add address"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={closeForm}
              disabled={isSubmitting}
              className="min-h-11 rounded-sm bg-card px-4"
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : null}

      {isLoading ? (
        <AddressListSkeleton />
      ) : loadError ? (
        <div className="space-y-3 rounded-xl border border-border bg-card p-5">
          <FeedbackAlert tone="error">{loadError}</FeedbackAlert>
          <Button
            type="button"
            variant="outline"
            onClick={() => setReloadKey((current) => current + 1)}
            className="min-h-11 rounded-sm bg-card px-4"
          >
            Try again
          </Button>
        </div>
      ) : addresses.length === 0 ? (
        <EmptyState
          title="No saved addresses yet"
          description="Add a shipping address so it is ready when you check out."
          action={
            <Button
              type="button"
              onClick={openCreateForm}
              className="min-h-11 rounded-sm px-5"
            >
              Add address
            </Button>
          }
        />
      ) : (
        <ul className="space-y-3">
          {addresses.map((address) => (
            <li
              key={address.id}
              className="rounded-xl border border-border bg-card p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-foreground">
                      {address.recipientName}
                    </p>
                    {address.isDefault ? (
                      <StatusBadge tone="accent">Default</StatusBadge>
                    ) : null}
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {address.phoneNumber}
                  </p>
                </div>
              </div>

              <address className="mt-3 text-sm not-italic leading-relaxed text-foreground">
                {address.addressLine}
                <br />
                {address.city}, {address.province} {address.postalCode}
              </address>

              {address.notes ? (
                <p className="mt-2 text-sm text-muted-foreground">
                  Note: {address.notes}
                </p>
              ) : null}

              <div className="mt-4 flex flex-wrap gap-2">
                {!address.isDefault ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void handleSetDefault(address)}
                    disabled={isRowBusy}
                    className="min-h-10 rounded-sm bg-card px-3"
                  >
                    {defaultingId === address.id
                      ? "Setting default..."
                      : "Set as default"}
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => openEditForm(address)}
                  disabled={isRowBusy}
                  className="min-h-10 rounded-sm bg-card px-3"
                >
                  Edit
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => setDeleteTarget(address)}
                  disabled={isRowBusy}
                  className="min-h-10 rounded-sm px-3"
                >
                  Delete
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {!isLoading && !loadError && pagination && pagination.totalPages > 1 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <p className="text-sm text-muted-foreground">
            Page {pagination.page} of {pagination.totalPages}
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={pagination.page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              className="min-h-10 rounded-sm bg-card px-3"
            >
              Previous
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => setPage((current) => current + 1)}
              className="min-h-10 rounded-sm bg-card px-3"
            >
              Next
            </Button>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete address?"
        description={
          deleteTarget
            ? `"${deleteTarget.recipientName}" at ${deleteTarget.addressLine} will be permanently removed.`
            : ""
        }
        confirmLabel="Delete address"
        isPending={isDeleting}
        onConfirm={() => {
          void handleDelete();
        }}
        onCancel={() => {
          if (!isDeleting) {
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
}
