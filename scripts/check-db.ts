import "dotenv/config";

async function checkDatabaseConnection(): Promise<void> {
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL is not set. Add it to .env before running db:check.");
    process.exitCode = 1;
    return;
  }

  const { prisma } = await import("../src/lib/db/prisma");

  try {
    await prisma.$queryRaw`SELECT 1`;
    console.log("Database connection OK");
  } catch (error) {
    console.error(
      "Database connection failed:",
      error instanceof Error ? error.message : error,
    );
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

await checkDatabaseConnection();
