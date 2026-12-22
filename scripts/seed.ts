import "dotenv/config";
import { prisma } from "../src/lib/db/prisma";

type SeedVariant = {
  sku: string;
  size: string;
  colorName: string;
  colorCode: string;
  priceAdjustment: number;
  stockQuantity: number;
  isActive: boolean;
};

type SeedProduct = {
  slug: string;
  categorySlug: string;
  name: string;
  description: string;
  basePrice: number;
  status: "draft" | "active";
  variants: SeedVariant[];
};

const seedCategories = [
  {
    name: "Development Tops",
    slug: "dev-tops",
    description: "Development-only placeholder tops.",
  },
  {
    name: "Development Outerwear",
    slug: "dev-outerwear",
    description: "Development-only placeholder outerwear.",
  },
] as const;

const seedProducts: SeedProduct[] = [
  {
    slug: "dev-linen-shirt",
    categorySlug: "dev-tops",
    name: "Development Linen Shirt",
    description: "Development-only placeholder product.",
    basePrice: 249000,
    status: "active",
    variants: [
      {
        sku: "DEV-LINEN-SHIRT-M-SAND",
        size: "M",
        colorName: "Sand",
        colorCode: "#D8C3A5",
        priceAdjustment: 0,
        stockQuantity: 12,
        isActive: true,
      },
      {
        sku: "DEV-LINEN-SHIRT-L-INK",
        size: "L",
        colorName: "Ink",
        colorCode: "#004D4D",
        priceAdjustment: 10000,
        stockQuantity: 8,
        isActive: true,
      },
    ],
  },
  {
    slug: "dev-field-jacket",
    categorySlug: "dev-outerwear",
    name: "Development Field Jacket",
    description: "Development-only placeholder product.",
    basePrice: 599000,
    status: "active",
    variants: [
      {
        sku: "DEV-FIELD-JACKET-M-OLIVE",
        size: "M",
        colorName: "Olive",
        colorCode: "#6B705C",
        priceAdjustment: 0,
        stockQuantity: 6,
        isActive: true,
      },
      {
        sku: "DEV-FIELD-JACKET-L-OLIVE",
        size: "L",
        colorName: "Olive",
        colorCode: "#6B705C",
        priceAdjustment: 0,
        stockQuantity: 0,
        isActive: false,
      },
    ],
  },
  {
    slug: "dev-draft-tee",
    categorySlug: "dev-tops",
    name: "Development Draft Tee",
    description: "Development-only placeholder draft product.",
    basePrice: 149000,
    status: "draft",
    variants: [
      {
        sku: "DEV-DRAFT-TEE-M-ICE",
        size: "M",
        colorName: "Ice",
        colorCode: "#E8FFFB",
        priceAdjustment: 0,
        stockQuantity: 4,
        isActive: true,
      },
    ],
  },
];

async function seedDatabase(): Promise<void> {
  if (process.env.NODE_ENV === "production") {
    console.error("Refusing to seed development data in production.");
    process.exitCode = 1;
    return;
  }

  const categoryIds = new Map<string, string>();

  await prisma.$transaction(async (tx) => {
    for (const category of seedCategories) {
      const savedCategory = await tx.category.upsert({
        where: { slug: category.slug },
        update: {
          name: category.name,
          description: category.description,
          isActive: true,
        },
        create: category,
        select: { id: true },
      });

      categoryIds.set(category.slug, savedCategory.id);
    }

    for (const product of seedProducts) {
      const categoryId = categoryIds.get(product.categorySlug);

      if (!categoryId) {
        throw new Error(`Missing seed category: ${product.categorySlug}`);
      }

      const savedProduct = await tx.product.upsert({
        where: { slug: product.slug },
        update: {
          categoryId,
          name: product.name,
          description: product.description,
          basePrice: product.basePrice,
          status: product.status,
        },
        create: {
          categoryId,
          name: product.name,
          slug: product.slug,
          description: product.description,
          basePrice: product.basePrice,
          status: product.status,
        },
        select: { id: true },
      });

      for (const variant of product.variants) {
        await tx.productVariant.upsert({
          where: { sku: variant.sku },
          update: {
            productId: savedProduct.id,
            size: variant.size,
            colorName: variant.colorName,
            colorCode: variant.colorCode,
            priceAdjustment: variant.priceAdjustment,
            stockQuantity: variant.stockQuantity,
            isActive: variant.isActive,
          },
          create: {
            productId: savedProduct.id,
            sku: variant.sku,
            size: variant.size,
            colorName: variant.colorName,
            colorCode: variant.colorCode,
            priceAdjustment: variant.priceAdjustment,
            stockQuantity: variant.stockQuantity,
            isActive: variant.isActive,
          },
        });
      }
    }
  });

  console.log(
    `Seed complete: ${seedCategories.length} categories, ${seedProducts.length} products.`,
  );
}

try {
  await seedDatabase();
} catch (error) {
  console.error(
    "Failed to seed development data:",
    error instanceof Error ? error.message : error,
  );
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
