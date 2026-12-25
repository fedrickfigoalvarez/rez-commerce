import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { ApiClientError } from "@/lib/api/client";
import {
  applyProductImageOrderUpdates,
  moveProductImage,
  sortProductImages,
  validateProductImageFile,
} from "@/lib/product-images/client";
import { MAX_PRODUCT_IMAGE_SIZE_BYTES } from "@/lib/product-images/object-key";
import {
  getProductImageUploadErrorMessage,
  uploadProductImageFile,
} from "@/lib/product-images/upload-client";

type FakeListener = (event: unknown) => void;

class FakeXMLHttpRequest {
  static instances: FakeXMLHttpRequest[] = [];

  method = "";
  url = "";
  async = false;
  status = 0;
  responseText = "";
  requestHeaders: Record<string, string> = {};
  sentBody: Document | XMLHttpRequestBodyInit | null = null;
  requestListeners = new Map<string, FakeListener[]>();
  uploadListeners = new Map<string, FakeListener[]>();

  upload = {
    addEventListener: (type: string, listener: FakeListener) => {
      const listeners = this.uploadListeners.get(type) ?? [];
      listeners.push(listener);
      this.uploadListeners.set(type, listeners);
    },
  };

  constructor() {
    FakeXMLHttpRequest.instances.push(this);
  }

  open(method: string, url: string, isAsync = true): void {
    this.method = method;
    this.url = url;
    this.async = isAsync;
  }

  setRequestHeader(name: string, value: string): void {
    this.requestHeaders[name] = value;
  }

  addEventListener(type: string, listener: FakeListener): void {
    const listeners = this.requestListeners.get(type) ?? [];
    listeners.push(listener);
    this.requestListeners.set(type, listeners);
  }

  send(body?: Document | XMLHttpRequestBodyInit | null): void {
    this.sentBody = body ?? null;
  }

  emitUploadProgress(loaded: number, total: number): void {
    for (const listener of this.uploadListeners.get("progress") ?? []) {
      listener({
        lengthComputable: true,
        loaded,
        total,
      });
    }
  }

  emitLoad(status: number, responseText = ""): void {
    this.status = status;
    this.responseText = responseText;

    for (const listener of this.requestListeners.get("load") ?? []) {
      listener(new Event("load"));
    }
  }

  emitError(): void {
    for (const listener of this.requestListeners.get("error") ?? []) {
      listener(new Event("error"));
    }
  }
}

const originalXMLHttpRequest = globalThis.XMLHttpRequest;

beforeEach(() => {
  FakeXMLHttpRequest.instances = [];
  globalThis.XMLHttpRequest =
    FakeXMLHttpRequest as unknown as typeof XMLHttpRequest;
});

afterEach(() => {
  globalThis.XMLHttpRequest = originalXMLHttpRequest;
});

describe("validateProductImageFile", () => {
  test("accepts supported images within the size limit", () => {
    for (const type of [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/avif",
    ]) {
      expect(
        validateProductImageFile({
          name: "product.png",
          type,
          size: MAX_PRODUCT_IMAGE_SIZE_BYTES,
        }),
      ).toBeNull();
    }
  });

  test("rejects unsupported types, empty files, and oversized images", () => {
    expect(
      validateProductImageFile({
        name: "product.svg",
        type: "image/svg+xml",
        size: 1024,
      }),
    ).toBe("Use a JPEG, PNG, WebP, or AVIF image.");
    expect(
      validateProductImageFile({
        name: "product.png",
        type: "image/png",
        size: 0,
      }),
    ).toBe("The selected file is empty.");
    expect(
      validateProductImageFile({
        name: "product.png",
        type: "image/png",
        size: MAX_PRODUCT_IMAGE_SIZE_BYTES + 1,
      }),
    ).toBe("Maximum file size is 5 MB.");
  });
});

describe("product image ordering", () => {
  const images = [
    {
      id: "image-c",
      sortOrder: 2,
      createdAt: "2026-12-21T10:00:03.000Z",
    },
    {
      id: "image-a",
      sortOrder: 0,
      createdAt: "2026-12-21T10:00:01.000Z",
    },
    {
      id: "image-b",
      sortOrder: 1,
      createdAt: "2026-12-21T10:00:02.000Z",
    },
  ];

  test("sorts by sort order, then creation time and id", () => {
    expect(sortProductImages(images).map((image) => image.id)).toEqual([
      "image-a",
      "image-b",
      "image-c",
    ]);
    expect(
      sortProductImages([
        { id: "image-b", sortOrder: 0, createdAt: "2026-12-21T10:00:00.000Z" },
        { id: "image-a", sortOrder: 0, createdAt: "2026-12-21T10:00:00.000Z" },
      ]).map((image) => image.id),
    ).toEqual(["image-a", "image-b"]);
  });

  test("moves an image and returns the sort-order updates", () => {
    const result = moveProductImage(images, "image-b", "up");

    expect(result?.orderedImages.map((image) => image.id)).toEqual([
      "image-b",
      "image-a",
      "image-c",
    ]);
    expect(result?.orderUpdates).toEqual([
      { id: "image-b", sortOrder: 0 },
      { id: "image-a", sortOrder: 1 },
    ]);
  });

  test("rejects moves beyond the list boundaries or unknown images", () => {
    expect(moveProductImage(images, "image-a", "up")).toBeNull();
    expect(moveProductImage(images, "image-c", "down")).toBeNull();
    expect(moveProductImage(images, "missing", "down")).toBeNull();
  });

  test("applies saved order updates to the local list", () => {
    const result = moveProductImage(images, "image-b", "up");

    expect(result).not.toBeNull();
    const updated = applyProductImageOrderUpdates(
      images,
      result?.orderUpdates ?? [],
    );

    expect(updated.map((image) => image.id)).toEqual([
      "image-b",
      "image-a",
      "image-c",
    ]);
    expect(updated.map((image) => image.sortOrder)).toEqual([0, 1, 2]);
  });
});

describe("uploadProductImageFile", () => {
  test("uploads directly to storage and reports progress", async () => {
    const file = new File(["image-bytes"], "product.png", {
      type: "image/png",
    });
    const progress: number[] = [];
    const promise = uploadProductImageFile({
      file,
      uploadUrl:
        "https://example.supabase.co/storage/v1/object/upload/sign/product-images/products/image.png?token=token",
      onProgress: (percent) => progress.push(percent),
    });
    const request = FakeXMLHttpRequest.instances[0];

    expect(request).toBeDefined();
    expect(request?.method).toBe("PUT");
    expect(request?.url).toBe(
      "https://example.supabase.co/storage/v1/object/upload/sign/product-images/products/image.png?token=token",
    );
    expect(request?.requestHeaders).toEqual({ "Content-Type": "image/png" });
    expect(request?.sentBody).toBe(file);

    request?.emitUploadProgress(50, 100);
    request?.emitLoad(200);

    await promise;
    expect(progress).toEqual([50, 100]);
  });

  test("reports storage rejection messages", async () => {
    const promise = uploadProductImageFile({
      file: new File(["image-bytes"], "product.png", {
        type: "image/png",
      }),
      uploadUrl: "https://example.supabase.co/upload",
    });
    const request = FakeXMLHttpRequest.instances[0];

    request?.emitLoad(
      400,
      JSON.stringify({ message: "The object path is invalid" }),
    );

    await expect(promise).rejects.toThrow(
      "Storage rejected the upload: The object path is invalid",
    );
  });

  test("reports network failures", async () => {
    const promise = uploadProductImageFile({
      file: new File(["image-bytes"], "product.png", {
        type: "image/png",
      }),
      uploadUrl: "https://example.supabase.co/upload",
    });
    const request = FakeXMLHttpRequest.instances[0];

    request?.emitError();

    await expect(promise).rejects.toThrow(
      "Upload failed before reaching storage. Check your connection and try again.",
    );
  });
});

describe("getProductImageUploadErrorMessage", () => {
  test("uses API and upload error messages", () => {
    expect(
      getProductImageUploadErrorMessage(
        new ApiClientError(
          "SERVICE_UNAVAILABLE",
          "Image storage is temporarily unavailable. Please try again.",
          503,
        ),
      ),
    ).toBe("Image storage is temporarily unavailable. Please try again.");
    expect(getProductImageUploadErrorMessage(new Error("Upload failed."))).toBe(
      "Upload failed.",
    );
    expect(getProductImageUploadErrorMessage(null)).toBe(
      "Image upload failed. Please try again.",
    );
    expect(
      getProductImageUploadErrorMessage(
        new ApiClientError("VALIDATION_ERROR", "The request is invalid.", 400, [
          {
            field: "objectKey",
            message: "Object key extension does not match the uploaded image type.",
          },
        ]),
      ),
    ).toBe("Object key extension does not match the uploaded image type.");
  });
});
