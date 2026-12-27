"use client";

import { useState } from "react";
import Image from "next/image";
import { ImageOff } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/shadcn/button";
import type { ProductImageDto } from "@/lib/product-images/dto";

type ProductGalleryProps = {
  productName: string;
  images: ProductImageDto[];
};

export function ProductGallery({ productName, images }: ProductGalleryProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const selectedImage =
    images[Math.min(selectedIndex, Math.max(images.length - 1, 0))] ?? null;

  if (!selectedImage) {
    return (
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-xl border border-border bg-muted">
        <div
          role="img"
          aria-label={`No product images available for ${productName}`}
          className="flex h-full items-center justify-center text-muted-foreground"
        >
          <ImageOff className="size-8" aria-hidden="true" />
        </div>
      </div>
    );
  }

  const selectedAlt = selectedImage.altText?.trim() || productName;

  return (
    <div className="space-y-4">
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-xl border border-border bg-muted">
        <Image
          src={selectedImage.publicUrl}
          alt={selectedAlt}
          fill
          preload
          sizes="(min-width: 1024px) 52vw, 100vw"
          className="object-cover"
        />
      </div>
      {images.length > 1 ? (
        <ul
          role="list"
          aria-label="Product images"
          className="grid grid-cols-5 gap-3 sm:grid-cols-6"
        >
          {images.map((image, index) => {
            const isSelected = index === selectedIndex;
            const imageAlt = image.altText?.trim() || productName;

            return (
              <li key={image.id}>
                <Button
                  type="button"
                  variant="outline"
                  aria-label={`View image ${index + 1} of ${images.length}: ${imageAlt}`}
                  aria-pressed={isSelected}
                  onClick={() => setSelectedIndex(index)}
                  className={cn(
                    "relative aspect-[4/5] h-auto w-full overflow-hidden rounded-lg bg-muted p-0",
                    isSelected &&
                      "ring-2 ring-primary/60 ring-offset-2 ring-offset-background",
                  )}
                >
                  <Image
                    src={image.publicUrl}
                    alt=""
                    fill
                    sizes="120px"
                    className="object-cover"
                  />
                </Button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
