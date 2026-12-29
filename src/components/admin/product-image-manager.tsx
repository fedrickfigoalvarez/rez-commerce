"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import {
  ApiClientError,
  apiRequest,
  apiRequestNoContent,
} from "@/lib/api/client";
import {
  applyProductImageOrderUpdates,
  moveProductImage,
  sortProductImages,
  validateProductImageFile,
  type ProductImageMoveDirection,
} from "@/lib/product-images/client";
import type { ProductImageDto } from "@/lib/product-images/dto";
import {
  getProductImageUploadErrorMessage,
  uploadProductImageFile,
} from "@/lib/product-images/upload-client";
import type { ProductDetailDto } from "@/lib/products/service";
import { PRODUCT_IMAGE_BUCKET_OPTIONS } from "@/lib/storage/constants";
import { Button } from "@/components/ui/shadcn/button";
import { Input } from "@/components/ui/shadcn/input";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { FeedbackAlert } from "@/components/ui/feedback-alert";
import { StatusBadge } from "@/components/ui/status-badge";

type ProductImageManagerProps = {
  productId: string;
  initialImages: ProductImageDto[];
};

type PresignedProductImageUpload = {
  objectKey: string;
  uploadUrl: string;
  token: string;
  expiresAt: string;
};

type UploadStatus =
  | "queued"
  | "presigning"
  | "uploading"
  | "confirming"
  | "failed";

type PendingUpload = {
  id: string;
  fileName: string;
  previewUrl: string | null;
  status: UploadStatus;
  progress: number;
  error: string | null;
};

function getUploadStatusLabel(upload: PendingUpload): string {
  switch (upload.status) {
    case "queued":
      return "Queued";
    case "presigning":
      return "Preparing upload...";
    case "uploading":
      return `Uploading ${upload.progress}%`;
    case "confirming":
      return "Confirming upload...";
    case "failed":
      return "Upload failed";
  }
}

function getActionErrorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiClientError ? error.message : fallback;
}

export function ProductImageManager({
  productId,
  initialImages,
}: ProductImageManagerProps) {
  const [images, setImages] = useState<ProductImageDto[]>(() =>
    sortProductImages(initialImages),
  );
  const [pendingUploads, setPendingUploads] = useState<PendingUpload[]>([]);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [primaryPendingId, setPrimaryPendingId] = useState<string | null>(null);
  const [isReordering, setIsReordering] = useState(false);
  const [imageToRemove, setImageToRemove] = useState<ProductImageDto | null>(
    null,
  );
  const [isRemoving, setIsRemoving] = useState(false);
  const previewUrlsRef = useRef<Set<string>>(new Set());

  const isBusy =
    isUploading ||
    primaryPendingId !== null ||
    isReordering ||
    isRemoving;

  useEffect(() => {
    const previewUrls = previewUrlsRef.current;

    return () => {
      for (const previewUrl of previewUrls) {
        URL.revokeObjectURL(previewUrl);
      }

      previewUrls.clear();
    };
  }, []);

  function revokePreviewUrl(previewUrl: string | null): void {
    if (!previewUrl) {
      return;
    }

    URL.revokeObjectURL(previewUrl);
    previewUrlsRef.current.delete(previewUrl);
  }

  function updatePendingUpload(
    id: string,
    changes: Partial<PendingUpload>,
  ): void {
    setPendingUploads((current) =>
      current.map((upload) =>
        upload.id === id ? { ...upload, ...changes } : upload,
      ),
    );
  }

  function dismissPendingUpload(id: string): void {
    const target = pendingUploads.find((upload) => upload.id === id);
    revokePreviewUrl(target?.previewUrl ?? null);
    setPendingUploads((current) =>
      current.filter((upload) => upload.id !== id),
    );
  }

  async function reloadImages(): Promise<void> {
    const product = await apiRequest<ProductDetailDto>(
      `/api/v1/admin/products/${productId}`,
    );
    setImages(sortProductImages(product.images));
  }

  async function handleFileSelection(
    event: ChangeEvent<HTMLInputElement>,
  ): Promise<void> {
    const input = event.currentTarget;
    const selectedFiles = Array.from(input.files ?? []);
    input.value = "";

    if (selectedFiles.length === 0 || isBusy) {
      return;
    }

    setSuccessMessage(null);
    setActionError(null);

    const prepared = selectedFiles.map((file) => {
      const validationError = validateProductImageFile(file);
      const previewUrl = validationError ? null : URL.createObjectURL(file);

      if (previewUrl) {
        previewUrlsRef.current.add(previewUrl);
      }

      return {
        id: crypto.randomUUID(),
        file,
        previewUrl,
        validationError,
      };
    });

    setPendingUploads((current) => [
      ...current,
      ...prepared.map(
        (item): PendingUpload => ({
          id: item.id,
          fileName: item.file.name,
          previewUrl: item.previewUrl,
          status: item.validationError ? "failed" : "queued",
          progress: 0,
          error: item.validationError,
        }),
      ),
    ]);

    const validItems = prepared.filter((item) => !item.validationError);

    if (validItems.length === 0) {
      return;
    }

    setIsUploading(true);
    let uploadedCount = 0;

    try {
      for (const item of validItems) {
        try {
          updatePendingUpload(item.id, {
            status: "presigning",
            progress: 0,
            error: null,
          });

          const presigned = await apiRequest<PresignedProductImageUpload>(
            "/api/v1/admin/uploads/presign",
            {
              method: "POST",
              body: JSON.stringify({
                productId,
                mimeType: item.file.type,
                sizeBytes: item.file.size,
              }),
            },
          );

          updatePendingUpload(item.id, {
            status: "uploading",
            progress: 0,
          });

          await uploadProductImageFile({
            file: item.file,
            uploadUrl: presigned.uploadUrl,
            onProgress: (percent) => {
              updatePendingUpload(item.id, { progress: percent });
            },
          });

          updatePendingUpload(item.id, {
            status: "confirming",
            progress: 100,
          });

          const saved = await apiRequest<ProductImageDto>(
            "/api/v1/admin/uploads/confirm",
            {
              method: "POST",
              body: JSON.stringify({
                productId,
                objectKey: presigned.objectKey,
              }),
            },
          );

          setImages((current) =>
            sortProductImages([
              ...current.map((image) =>
                saved.isPrimary ? { ...image, isPrimary: false } : image,
              ),
              saved,
            ]),
          );
          revokePreviewUrl(item.previewUrl);
          setPendingUploads((current) =>
            current.filter((upload) => upload.id !== item.id),
          );
          uploadedCount += 1;
        } catch (error) {
          updatePendingUpload(item.id, {
            status: "failed",
            error: getProductImageUploadErrorMessage(error),
          });
        }
      }

      if (uploadedCount > 0) {
        setSuccessMessage(
          uploadedCount === 1
            ? "Image uploaded."
            : `${uploadedCount} images uploaded.`,
        );
      }
    } finally {
      setIsUploading(false);
    }
  }

  async function handleSetPrimary(imageId: string): Promise<void> {
    if (isBusy) {
      return;
    }

    setPrimaryPendingId(imageId);
    setActionError(null);
    setSuccessMessage(null);

    try {
      const saved = await apiRequest<ProductImageDto>(
        `/api/v1/admin/product-images/${imageId}`,
        {
          method: "PATCH",
          body: JSON.stringify({ isPrimary: true }),
        },
      );

      setImages((current) =>
        sortProductImages(
          current.map((image) =>
            image.id === saved.id
              ? saved
              : { ...image, isPrimary: false },
          ),
        ),
      );
      setSuccessMessage("Primary image updated.");
    } catch (error) {
      setActionError(
        getActionErrorMessage(
          error,
          "Unable to update the primary image right now. Please try again.",
        ),
      );
    } finally {
      setPrimaryPendingId(null);
    }
  }

  async function handleMoveImage(
    imageId: string,
    direction: ProductImageMoveDirection,
  ): Promise<void> {
    if (isBusy) {
      return;
    }

    const move = moveProductImage(images, imageId, direction);

    if (!move) {
      return;
    }

    setIsReordering(true);
    setActionError(null);
    setSuccessMessage(null);

    try {
      let updatedImages = images;

      for (const update of move.orderUpdates) {
        const saved = await apiRequest<ProductImageDto>(
          `/api/v1/admin/product-images/${update.id}`,
          {
            method: "PATCH",
            body: JSON.stringify({ sortOrder: update.sortOrder }),
          },
        );

        updatedImages = updatedImages.map((image) =>
          image.id === saved.id ? saved : image,
        );
      }

      setImages(applyProductImageOrderUpdates(updatedImages, move.orderUpdates));
      setSuccessMessage("Image order updated.");
    } catch (error) {
      setActionError(
        getActionErrorMessage(
          error,
          "Unable to reorder images right now. Please try again.",
        ),
      );

      try {
        await reloadImages();
      } catch (reloadError) {
        console.error(
          "Failed to reload product images after reorder error:",
          reloadError,
        );
      }
    } finally {
      setIsReordering(false);
    }
  }

  async function handleRemoveImage(): Promise<void> {
    if (!imageToRemove || isRemoving) {
      return;
    }

    const target = imageToRemove;
    setIsRemoving(true);
    setActionError(null);
    setSuccessMessage(null);

    try {
      await apiRequestNoContent(
        `/api/v1/admin/product-images/${target.id}`,
        {
          method: "DELETE",
        },
      );

      setImages((current) => {
        const remaining = sortProductImages(
          current.filter((image) => image.id !== target.id),
        );

        if (target.isPrimary && remaining.length > 0) {
          const [nextPrimary] = remaining;

          if (nextPrimary) {
            return [
              { ...nextPrimary, isPrimary: true },
              ...remaining.slice(1),
            ];
          }
        }

        return remaining;
      });
      setSuccessMessage("Image removed.");
      setImageToRemove(null);
    } catch (error) {
      setImageToRemove(null);
      setActionError(
        getActionErrorMessage(
          error,
          "Unable to remove the image right now. Please try again.",
        ),
      );
    } finally {
      setIsRemoving(false);
    }
  }

  return (
    <section className="rounded-xl border border-border bg-card p-5 sm:p-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-semibold text-foreground">
          Product images
        </h2>
        <p className="text-sm text-muted-foreground">
          Upload JPEG, PNG, WebP, or AVIF images up to 5 MB each. The first
          image becomes primary automatically, and the order below controls the
          gallery sequence.
        </p>
      </div>

      <div className="mt-5 space-y-4">
        {successMessage ? (
          <FeedbackAlert tone="success">{successMessage}</FeedbackAlert>
        ) : null}
        {actionError ? (
          <FeedbackAlert tone="error">{actionError}</FeedbackAlert>
        ) : null}

        <div className="rounded-xl border border-dashed border-border bg-background/50 p-4">
          <label
            htmlFor="product-image-upload"
            className="block text-sm font-medium text-foreground"
          >
            Upload images
          </label>
          <p
            id="product-image-upload-hint"
            className="mt-1 text-xs text-muted-foreground"
          >
            Select one or more files. Each image is saved only after storage
            confirmation succeeds.
          </p>
          <Input
            id="product-image-upload"
            name="productImages"
            type="file"
            multiple
            accept={PRODUCT_IMAGE_BUCKET_OPTIONS.allowedMimeTypes.join(",")}
            aria-describedby="product-image-upload-hint"
            disabled={isBusy}
            className="mt-3 h-auto cursor-pointer py-2 file:mr-3 file:h-8 file:items-center file:justify-center file:rounded-md file:bg-muted file:px-3 file:py-0 hover:file:bg-muted/80"
            onChange={(event) => {
              void handleFileSelection(event);
            }}
          />
        </div>

        {pendingUploads.length > 0 ? (
          <ul aria-label="Image uploads" className="space-y-3">
            {pendingUploads.map((upload) => (
              <li
                key={upload.id}
                className="flex gap-3 rounded-xl border border-border bg-background/50 p-3"
              >
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted">
                  {upload.previewUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- Local object URLs cannot be optimized by next/image.
                    <img
                      src={upload.previewUrl}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="px-1 text-center text-[10px] leading-tight text-muted-foreground">
                      No preview
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {upload.fileName}
                      </p>
                      <p
                        className={
                          upload.status === "failed"
                            ? "text-xs font-medium text-destructive"
                            : "text-xs text-muted-foreground"
                        }
                      >
                        {getUploadStatusLabel(upload)}
                      </p>
                    </div>
                    {upload.status === "failed" ? (
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => dismissPendingUpload(upload.id)}
                      >
                        Dismiss
                      </Button>
                    ) : null}
                  </div>

                  {upload.status !== "failed" ? (
                    <div
                      role="progressbar"
                      aria-label={`Upload progress for ${upload.fileName}`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={upload.progress}
                      className="h-2 overflow-hidden rounded-full bg-muted"
                    >
                      <div
                        className="h-full rounded-full bg-primary transition-[width] duration-150 motion-reduce:transition-none"
                        style={{ width: `${upload.progress}%` }}
                      />
                    </div>
                  ) : upload.error ? (
                    <p role="alert" className="text-xs text-destructive">
                      {upload.error}
                    </p>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        ) : null}

        {images.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border">
            <EmptyState
              title="No images yet"
              description="Upload product photos so customers can preview the item."
            />
          </div>
        ) : (
          <ul
            aria-label="Product images"
            className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
          >
            {images.map((image, index) => (
              <li
                key={image.id}
                className="overflow-hidden rounded-xl border border-border bg-background/50"
              >
                <div className="aspect-[4/5] w-full bg-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element -- Public Supabase Storage URLs are not configured as Next.js image hosts. */}
                  <img
                    src={image.publicUrl}
                    alt={image.altText?.trim() || `Product image ${index + 1}`}
                    loading="lazy"
                    className="h-full w-full object-contain"
                  />
                </div>
                <div className="space-y-3 p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground">
                        Image {index + 1}
                      </p>
                      {image.altText ? (
                        <p className="truncate text-xs text-muted-foreground">
                          {image.altText}
                        </p>
                      ) : null}
                    </div>
                    {image.isPrimary ? (
                      <StatusBadge tone="success">Primary</StatusBadge>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {!image.isPrimary ? (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => {
                          void handleSetPrimary(image.id);
                        }}
                      >
                        {primaryPendingId === image.id
                          ? "Setting..."
                          : "Set primary"}
                      </Button>
                    ) : null}
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={`Move image ${index + 1} up`}
                      disabled={isBusy || index === 0}
                      onClick={() => {
                        void handleMoveImage(image.id, "up");
                      }}
                    >
                      Up
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={`Move image ${index + 1} down`}
                      disabled={isBusy || index === images.length - 1}
                      onClick={() => {
                        void handleMoveImage(image.id, "down");
                      }}
                    >
                      Down
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => setImageToRemove(image)}
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={imageToRemove !== null}
        title="Remove image?"
        description={
          imageToRemove
            ? imageToRemove.isPrimary
              ? "This primary image will be removed from the product and storage. The next image in order will become primary. This cannot be undone."
              : "This image will be removed from the product and storage. This cannot be undone."
            : ""
        }
        confirmLabel="Remove image"
        isPending={isRemoving}
        onConfirm={() => {
          void handleRemoveImage();
        }}
        onCancel={() => {
          if (!isRemoving) {
            setImageToRemove(null);
          }
        }}
      />
    </section>
  );
}
