import { prismaAdapter } from "better-auth/adapters/prisma";
import { USER_ROLES } from "@/lib/auth/roles";
import { prisma } from "@/lib/db/prisma";

export function createAuthConfig(
  env: Record<string, string | undefined> = process.env,
) {
  const authSecret = env.BETTER_AUTH_SECRET;
  const baseURL = env.BETTER_AUTH_URL;

  if (!authSecret) {
    throw new Error("BETTER_AUTH_SECRET is not set.");
  }

  if (!baseURL) {
    throw new Error("BETTER_AUTH_URL is not set.");
  }

  return {
    secret: authSecret,
    baseURL,
    database: prismaAdapter(prisma, {
      provider: "postgresql",
    }),
    emailAndPassword: {
      enabled: true,
    },
    user: {
      additionalFields: {
        role: {
          type: [...USER_ROLES],
          required: true,
          defaultValue: "customer",
          input: false,
        },
      },
    },
  };
}
