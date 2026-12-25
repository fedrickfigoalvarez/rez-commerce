import { ApiClientError } from "@/lib/api/client";

export type ProductImageUploadOptions = {
  file: File;
  uploadUrl: string;
  onProgress?: (percent: number) => void;
};

function getStorageUploadError(request: XMLHttpRequest): string {
  try {
    const body = JSON.parse(request.responseText) as {
      message?: unknown;
      error?: unknown;
    };

    if (typeof body.message === "string" && body.message.trim()) {
      return `Storage rejected the upload: ${body.message.trim()}`;
    }

    if (typeof body.error === "string" && body.error.trim()) {
      return `Storage rejected the upload: ${body.error.trim()}`;
    }
  } catch {
    // Use the generic status message when the Storage response is not JSON.
  }

  return `Storage rejected the upload (HTTP ${request.status}). Please try again.`;
}

export function uploadProductImageFile({
  file,
  uploadUrl,
  onProgress,
}: ProductImageUploadOptions): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("PUT", uploadUrl, true);
    request.setRequestHeader("Content-Type", file.type);

    request.upload.addEventListener("progress", (event) => {
      if (!onProgress || !event.lengthComputable || event.total <= 0) {
        return;
      }

      onProgress(
        Math.min(100, Math.round((event.loaded / event.total) * 100)),
      );
    });

    request.addEventListener("load", () => {
      if (request.status >= 200 && request.status < 300) {
        onProgress?.(100);
        resolve();
        return;
      }

      reject(new Error(getStorageUploadError(request)));
    });

    request.addEventListener("error", () => {
      reject(
        new Error(
          "Upload failed before reaching storage. Check your connection and try again.",
        ),
      );
    });

    request.addEventListener("abort", () => {
      reject(new Error("Upload was cancelled. Please try again."));
    });

    request.send(file);
  });
}

export function getProductImageUploadErrorMessage(error: unknown): string {
  if (error instanceof ApiClientError) {
    return error.details[0]?.message ?? error.message;
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return "Image upload failed. Please try again.";
}
