import Link from "next/link";
import { UserRound } from "lucide-react";
import { Button } from "@/components/ui/shadcn/button";
import { getAuthenticatedUser } from "@/lib/auth/guards";

export async function StoreAccountLink() {
  const user = await getAuthenticatedUser();
  const label = user ? "Account" : "Sign in";
  const accessibleLabel = user ? `Account for ${user.name}` : "Sign in";

  return (
    <Button
      asChild
      variant="ghost"
      className="h-10 rounded-full px-2.5 sm:px-3"
    >
      <Link href={user ? "/account" : "/sign-in"} aria-label={accessibleLabel}>
        <UserRound className="size-4" aria-hidden="true" />
        <span className="hidden lg:inline">{label}</span>
      </Link>
    </Button>
  );
}
