import type { ReactNode } from "react";

type FeedbackAlertProps = {
  tone: "error" | "success" | "info";
  children: ReactNode;
};

const toneClassNames = {
  error: "border-danger/30 bg-danger/5 text-danger",
  success: "border-success/30 bg-success/10 text-success",
  info: "border-accent/30 bg-accent-soft/60 text-accent-strong",
} as const;

export function FeedbackAlert({ tone, children }: FeedbackAlertProps) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      aria-live="polite"
      className={`rounded-sm border px-3 py-2.5 text-sm ${toneClassNames[tone]}`}
    >
      {children}
    </div>
  );
}
