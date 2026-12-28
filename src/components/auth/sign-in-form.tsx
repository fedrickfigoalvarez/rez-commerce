"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { TextField } from "@/components/auth/text-field";
import { Button } from "@/components/ui/shadcn/button";
import { authClient } from "@/lib/auth/auth-client";
import { resolvePostSignInDestination } from "@/lib/auth/navigation";
import { isUserRole } from "@/lib/auth/roles";

type FieldErrors = {
  email?: string;
  password?: string;
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateFields(email: string, password: string): FieldErrors {
  const errors: FieldErrors = {};

  if (!email.trim()) {
    errors.email = "Email is required.";
  } else if (!emailPattern.test(email.trim())) {
    errors.email = "Enter a valid email address.";
  }

  if (!password) {
    errors.password = "Password is required.";
  }

  return errors;
}

export function SignInForm({
  callbackUrl = null,
}: {
  callbackUrl?: string | null;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    setFormError(null);
    const errors = validateFields(email, password);
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      return;
    }

    setIsSubmitting(true);

    try {
      const { data, error } = await authClient.signIn.email({
        email: email.trim(),
        password,
      });

      if (error) {
        setFormError(
          error.status === 400 || error.status === 401 || error.status === 403
            ? "Invalid email or password."
            : "Unable to sign in right now. Please try again.",
        );
        return;
      }

      const role =
        data?.user && isUserRole(data.user.role) ? data.user.role : "customer";
      router.replace(resolvePostSignInDestination(role, callbackUrl));
      router.refresh();
    } catch {
      setFormError("Unable to sign in right now. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="rounded-sm border border-border bg-card p-6 sm:p-8">
      <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
        Sign in
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Welcome back. Enter your account details to continue.
      </p>

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
        {formError ? (
          <p
            role="alert"
            aria-live="polite"
            className="rounded-sm border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive"
          >
            {formError}
          </p>
        ) : null}

        <TextField
          id="sign-in-email"
          name="email"
          type="email"
          label="Email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          error={fieldErrors.email}
          disabled={isSubmitting}
          onChange={(event) => setEmail(event.target.value)}
        />

        <TextField
          id="sign-in-password"
          name="password"
          type="password"
          label="Password"
          autoComplete="current-password"
          value={password}
          error={fieldErrors.password}
          disabled={isSubmitting}
          onChange={(event) => setPassword(event.target.value)}
        />

        <Button
          type="submit"
          disabled={isSubmitting}
          aria-busy={isSubmitting}
          className="min-h-11 w-full rounded-sm px-4 py-2.5"
        >
          {isSubmitting ? "Signing in..." : "Sign in"}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        New here?{" "}
        <Link
          href="/sign-up"
          className="font-medium text-primary underline underline-offset-4 outline-none hover:text-primary/80 focus-visible:ring-2 focus-visible:ring-ring"
        >
          Create an account
        </Link>
      </p>
    </section>
  );
}
