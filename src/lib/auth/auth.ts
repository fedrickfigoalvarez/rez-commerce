import { betterAuth } from "better-auth";
import { createAuthConfig } from "@/lib/auth/config";

export const auth = betterAuth(createAuthConfig());
