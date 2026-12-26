"use client";

import { useEffect } from "react";
import Link from "next/link";
import { FeedbackAlert } from "@/components/ui/feedback-alert";
import { Button } from "@/components/ui/shadcn/button";

export default function StoreError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-5 px-4 py-16 sm:px-6 lg:px-8">
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          Something went wrong
        </p>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
          This page could not be loaded
        </h1>
      </div>
      <FeedbackAlert tone="error">
        An unexpected error interrupted the page. Try again, or return to the
        storefront.
      </FeedbackAlert>
      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          onClick={() => retry()}
          className="min-h-11 rounded-sm px-5 py-2.5"
        >
          Try again
        </Button>
        <Button
          asChild
          variant="outline"
          className="min-h-11 rounded-sm bg-card px-5 py-2.5"
        >
          <Link href="/">Back to home</Link>
        </Button>
      </div>
    </section>
  );
}
