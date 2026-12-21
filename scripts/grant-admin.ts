import "dotenv/config";
import { prisma } from "../src/lib/db/prisma";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function grantAdminRole(): Promise<void> {
  if (process.env.NODE_ENV === "production") {
    console.error("Refusing to provision admin roles in production.");
    process.exitCode = 1;
    return;
  }

  const email = process.argv[2]?.trim().toLowerCase();

  if (!email || !emailPattern.test(email)) {
    console.error("Usage: bun run admin:grant -- <email>");
    process.exitCode = 1;
    return;
  }

  try {
    const user = await prisma.user.findFirst({
      where: {
        email: {
          equals: email,
          mode: "insensitive",
        },
      },
      select: { id: true, role: true },
    });

    if (!user) {
      console.error(
        "No user found with that email. Register the account first, then grant the admin role.",
      );
      process.exitCode = 1;
      return;
    }

    if (user.role === "admin") {
      console.log("User already has the admin role.");
      return;
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { role: "admin" },
    });

    console.log("User granted the admin role.");
  } catch (error) {
    console.error(
      "Failed to grant admin role:",
      error instanceof Error ? error.message : error,
    );
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

await grantAdminRole();
