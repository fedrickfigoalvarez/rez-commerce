import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/auth";
import { isUserRole, type UserRole } from "@/lib/auth/roles";
import { getServerSession } from "@/lib/auth/session";

export type AuthenticatedUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
};

export type AuthGuardErrorCode = "UNAUTHENTICATED" | "FORBIDDEN";

export class AuthGuardError extends Error {
  readonly code: AuthGuardErrorCode;

  constructor(code: AuthGuardErrorCode, message: string) {
    super(message);
    this.name = "AuthGuardError";
    this.code = code;
  }
}

type SessionUserLike = {
  id: string;
  name: string;
  email: string;
  role?: unknown;
};

function toAuthenticatedUser(user: SessionUserLike): AuthenticatedUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: isUserRole(user.role) ? user.role : "customer",
  };
}

export async function getAuthenticatedUser(): Promise<AuthenticatedUser | null> {
  const session = await getServerSession();

  if (!session) {
    return null;
  }

  return toAuthenticatedUser(session.user);
}

export async function requireUser(): Promise<AuthenticatedUser> {
  const user = await getAuthenticatedUser();

  if (!user) {
    redirect("/sign-in");
  }

  return user;
}

export async function requireAdmin(): Promise<AuthenticatedUser> {
  const user = await getAuthenticatedUser();

  if (!user) {
    redirect("/sign-in");
  }

  if (user.role !== "admin") {
    redirect("/");
  }

  return user;
}

export async function requireRequestUser(
  request: Request,
): Promise<AuthenticatedUser> {
  const session = await auth.api.getSession({
    headers: request.headers,
  });

  if (!session) {
    throw new AuthGuardError("UNAUTHENTICATED", "Authentication is required.");
  }

  return toAuthenticatedUser(session.user);
}

export async function requireRequestAdmin(
  request: Request,
): Promise<AuthenticatedUser> {
  const user = await requireRequestUser(request);

  if (user.role !== "admin") {
    throw new AuthGuardError("FORBIDDEN", "Admin access is required.");
  }

  return user;
}
