import { describe, expect, test } from "bun:test";
import {
  MAX_PRODUCT_IMAGE_SIZE_BYTES,
  generateProductImageObjectKey,
  isValidProductImageObjectKey,
  objectKeyMatchesMimeType,
} from "@/lib/product-images/object-key";
import {
  confirmProductImageUploadSchema,
  presignProductImageUploadSchema,
  updateProductImageSchema,
} from "@/lib/product-images/schemas";

const validObjectKey =
  "products/0f1c2f0a-7f5f-4f2a-9f5b-1b2c3d4e5f60.webp";

describe("product image object keys", () => {
  test("generates keys with the extension for the MIME type", () => {
    expect(generateProductImageObjectKey("image/jpeg")).toMatch(
      /^products\/[0-9a-f-]{36}\.jpg$/,
    );
    expect(generateProductImageObjectKey("image/png")).toMatch(
      /^products\/[0-9a-f-]{36}\.png$/,
    );
    expect(generateProductImageObjectKey("image/webp")).toMatch(
      /^products\/[0-9a-f-]{36}\.webp$/,
    );
    expect(generateProductImageObjectKey("image/avif")).toMatch(
      /^products\/[0-9a-f-]{36}\.avif$/,
    );
  });

  test("rejects user-supplied or malformed object keys", () => {
    expect(isValidProductImageObjectKey(validObjectKey)).toBe(true);
    expect(isValidProductImageObjectKey("../other/image.webp")).toBe(false);
    expect(isValidProductImageObjectKey("products/image.webp")).toBe(false);
    expect(
      isValidProductImageObjectKey(
        "products/0f1c2f0a-7f5f-4f2a-9f5b-1b2c3d4e5f60.svg",
      ),
    ).toBe(false);
  });

  test("checks that the key extension matches the MIME type", () => {
    expect(objectKeyMatchesMimeType(validObjectKey, "image/webp")).toBe(true);
    expect(objectKeyMatchesMimeType(validObjectKey, "image/png")).toBe(false);
    expect(objectKeyMatchesMimeType(validObjectKey, "image/svg+xml")).toBe(
      false,
    );
  });
});

describe("presignProductImageUploadSchema", () => {
  test("accepts supported image metadata", () => {
    const result = presignProductImageUploadSchema.parse({
      productId: " product-1 ",
      mimeType: "image/webp",
      sizeBytes: 12345,
    });

    expect(result).toEqual({
      productId: "product-1",
      mimeType: "image/webp",
      sizeBytes: 12345,
    });
  });

  test("rejects unsupported MIME types", () => {
    const result = presignProductImageUploadSchema.safeParse({
      productId: "product-1",
      mimeType: "image/svg+xml",
      sizeBytes: 12345,
    });

    expect(result.success).toBe(false);
  });

  test("rejects empty, non-integer, and oversized files", () => {
    for (const sizeBytes of [
      0,
      1.5,
      MAX_PRODUCT_IMAGE_SIZE_BYTES + 1,
    ]) {
      const result = presignProductImageUploadSchema.safeParse({
        productId: "product-1",
        mimeType: "image/png",
        sizeBytes,
      });

      expect(result.success).toBe(false);
    }
  });
});

describe("confirmProductImageUploadSchema", () => {
  test("accepts generated object keys and optional metadata", () => {
    const result = confirmProductImageUploadSchema.parse({
      productId: "product-1",
      objectKey: ` ${validObjectKey} `,
      altText: " Linen shirt ",
      sortOrder: 1,
      isPrimary: true,
    });

    expect(result).toEqual({
      productId: "product-1",
      objectKey: validObjectKey,
      altText: "Linen shirt",
      sortOrder: 1,
      isPrimary: true,
    });
  });

  test("rejects arbitrary storage paths", () => {
    for (const objectKey of [
      "../other/image.webp",
      "products/../../image.webp",
      "products/image.webp",
      "https://example.com/image.webp",
    ]) {
      const result = confirmProductImageUploadSchema.safeParse({
        productId: "product-1",
        objectKey,
      });

      expect(result.success).toBe(false);
    }
  });

  test("rejects negative sort order and long alt text", () => {
    expect(
      confirmProductImageUploadSchema.safeParse({
        productId: "product-1",
        objectKey: validObjectKey,
        sortOrder: -1,
      }).success,
    ).toBe(false);
    expect(
      confirmProductImageUploadSchema.safeParse({
        productId: "product-1",
        objectKey: validObjectKey,
        altText: "a".repeat(201),
      }).success,
    ).toBe(false);
  });
});

describe("updateProductImageSchema", () => {
  test("requires at least one known field", () => {
    expect(updateProductImageSchema.safeParse({}).success).toBe(false);
    expect(
      updateProductImageSchema.safeParse({ unknown: true }).success,
    ).toBe(false);
  });

  test("accepts nullable alt text, sort order, and primary flag", () => {
    expect(
      updateProductImageSchema.parse({
        altText: null,
        sortOrder: 3,
        isPrimary: false,
      }),
    ).toEqual({
      altText: null,
      sortOrder: 3,
      isPrimary: false,
    });
  });
});
