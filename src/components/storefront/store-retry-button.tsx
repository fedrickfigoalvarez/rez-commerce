"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui/shadcn/button";

type StoreRetryButtonProps = {
  label?: string;
};

export function StoreRetryButton({ label = "Try again" }: StoreRetryButtonProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      variant="outline"
      disabled={isPending}
      onClick={() => startTransition(() => router.refresh())}
      className="min-h-11 rounded-sm bg-card px-5 py-2.5"
    >
      {isPending ? "Retrying..." : label}
    </Button>
  );
}
