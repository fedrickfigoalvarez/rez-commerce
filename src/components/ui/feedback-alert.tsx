import type { ReactNode } from "react";
import { Alert, AlertDescription } from "@/components/ui/shadcn/alert";

type FeedbackAlertProps = {
  tone: "error" | "success" | "info";
  children: ReactNode;
};

const toneClassNames = {
  error: "border-destructive/30 bg-destructive/5 text-destructive",
  success: "border-primary/30 bg-primary/5 text-primary",
  info: "border-secondary bg-secondary/40 text-secondary-foreground",
} as const;

export function FeedbackAlert({ tone, children }: FeedbackAlertProps) {
  return (
    <Alert
      role={tone === "error" ? "alert" : "status"}
      aria-live="polite"
      variant={tone === "error" ? "destructive" : "default"}
      className={toneClassNames[tone]}
    >
      <AlertDescription className="text-current">{children}</AlertDescription>
    </Alert>
  );
}
