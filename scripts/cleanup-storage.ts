import "dotenv/config";

async function runStorageCleanup(): Promise<void> {
  try {
    const { cleanupAbandonedProductImageUploads } = await import(
      "../src/lib/product-images/service"
    );
    const { deletedCount } = await cleanupAbandonedProductImageUploads();

    console.log(
      `Removed ${deletedCount} abandoned product image upload${deletedCount === 1 ? "" : "s"}.`,
    );
  } catch (error) {
    console.error(
      "Storage cleanup failed:",
      error instanceof Error ? error.message : error,
    );
    process.exitCode = 1;
  }
}

await runStorageCleanup();
