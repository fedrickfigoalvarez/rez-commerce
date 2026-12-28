import type { UserRole } from "@/lib/auth/roles";

const INTERNAL_URL_ORIGIN = "http://internal.local";
const UNSAFE_CALLBACK_CHARACTERS = /[\u0000-\u001f\u007f\\]/;
const AUTH_ROUTES = new Set(["/sign-in", "/sign-up"]);

export function getSafeCallbackUrl(
  value: string | null | undefined,
): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const candidate = value.trim();

  if (!candidate.startsWith("/") || candidate.startsWith("//")) {
    return null;
  }

  if (UNSAFE_CALLBACK_CHARACTERS.test(candidate)) {
    return null;
  }

  let parsed: URL;

  try {
    parsed = new URL(candidate, INTERNAL_URL_ORIGIN);
  } catch {
    return null;
  }

  if (
    parsed.origin !== INTERNAL_URL_ORIGIN ||
    parsed.pathname.startsWith("//") ||
    AUTH_ROUTES.has(parsed.pathname)
  ) {
    return null;
  }

  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
}

export type SignInSearchParams = {
  callbackURL?: string | string[];
  callbackUrl?: string | string[];
};

export function getSignInCallbackUrl(
  params: SignInSearchParams,
): string | null {
  const rawCallbackUrl = params.callbackURL ?? params.callbackUrl;

  return getSafeCallbackUrl(
    Array.isArray(rawCallbackUrl) ? rawCallbackUrl[0] : rawCallbackUrl,
  );
}

export function resolvePostSignInDestination(
  role: UserRole,
  callbackUrl?: string | null,
): string {
  const safeCallbackUrl = getSafeCallbackUrl(callbackUrl);

  if (safeCallbackUrl) {
    return safeCallbackUrl;
  }

  return role === "admin" ? "/admin" : "/";
}

export function getAdminDashboardHref(role: UserRole): string | null {
  return role === "admin" ? "/admin" : null;
}
