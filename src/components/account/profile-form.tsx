"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/shadcn/button";
import { FeedbackAlert } from "@/components/ui/feedback-alert";
import { TextField } from "@/components/ui/text-field";
import { profileUpdateSchema } from "@/lib/account/schemas";
import { authClient } from "@/lib/auth/auth-client";
import { collectFieldErrors } from "@/lib/form";

export function ProfileForm({ initialName }: { initialName: string }) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [isSaved, setIsSaved] = useState(false);
  const [isPending, setIsPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isPending) {
      return;
    }

    setError(null);
    setIsSaved(false);

    const parsed = profileUpdateSchema.safeParse({ name });

    if (!parsed.success) {
      setFieldErrors(collectFieldErrors(parsed.error.issues));
      return;
    }

    setFieldErrors({});
    setIsPending(true);

    try {
      const { error: updateError } = await authClient.updateUser({
        name: parsed.data.name,
      });

      if (updateError) {
        setError("Unable to update your profile right now. Please try again.");
        return;
      }

      setName(parsed.data.name);
      setIsSaved(true);
      router.refresh();
    } catch {
      setError("Unable to update your profile right now. Please try again.");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="max-w-md">
        <TextField
          id="profile-name"
          name="name"
          label="Name"
          autoComplete="name"
          maxLength={100}
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            setIsSaved(false);
          }}
          error={fieldErrors.name}
          disabled={isPending}
          hint="This is the name shown on your account."
        />
      </div>

      {error ? <FeedbackAlert tone="error">{error}</FeedbackAlert> : null}
      {isSaved ? (
        <FeedbackAlert tone="success">Profile updated.</FeedbackAlert>
      ) : null}

      <Button
        type="submit"
        disabled={isPending}
        aria-busy={isPending}
        className="min-h-11 rounded-sm px-5"
      >
        {isPending ? "Saving..." : "Save changes"}
      </Button>
    </form>
  );
}
