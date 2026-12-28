import type { Metadata } from "next";
import { SignInForm } from "@/components/auth/sign-in-form";
import {
  getSignInCallbackUrl,
  type SignInSearchParams,
} from "@/lib/auth/navigation";

export const instant = false;

export const metadata: Metadata = {
  title: "Sign in",
};

type SignInPageProps = {
  searchParams: Promise<SignInSearchParams>;
};

export default async function SignInPage({ searchParams }: SignInPageProps) {
  const params = await searchParams;

  return <SignInForm callbackUrl={getSignInCallbackUrl(params)} />;
}
