import "dotenv/config";

async function runStorageCheck(): Promise<void> {
  try {
    const { verifyStorageBucket } = await import(
      "../src/lib/storage/service"
    );
    const { name, isPublic } = await verifyStorageBucket();

    console.log(
      `Storage connection OK: bucket "${name}" is ${isPublic ? "public" : "private"}.`,
    );
  } catch (error) {
    console.error(
      "Storage check failed:",
      error instanceof Error ? error.message : error,
    );
    process.exitCode = 1;
  }
}

await runStorageCheck();
