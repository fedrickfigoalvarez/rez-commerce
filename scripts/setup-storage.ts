import "dotenv/config";

async function runStorageSetup(): Promise<void> {
  try {
    const { ensureProductImageBucket } = await import(
      "../src/lib/storage/service"
    );
    const { bucket, created } = await ensureProductImageBucket();

    console.log(
      created
        ? `Created public Storage bucket "${bucket}".`
        : `Updated public Storage bucket "${bucket}".`,
    );
  } catch (error) {
    console.error(
      "Storage setup failed:",
      error instanceof Error ? error.message : error,
    );
    process.exitCode = 1;
  }
}

await runStorageSetup();
