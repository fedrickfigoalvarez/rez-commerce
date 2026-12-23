import type { ReactNode } from "react";

export type StatusBadgeTone =
  | "success"
  | "warning"
  | "danger"
  | "neutral"
  | "accent";

const toneClassNames: Record<StatusBadgeTone, string> = {
  success: "border-success/30 bg-success/10 text-success",
  warning: "border-warning/30 bg-warning/10 text-warning",
  danger: "border-danger/30 bg-danger/10 text-danger",
  neutral: "border-border bg-background text-muted",
  accent: "border-accent/30 bg-accent-soft text-accent-strong",
};

type StatusBadgeProps = {
  tone?: StatusBadgeTone;
  children: ReactNode;
};

export function StatusBadge({
  tone = "neutral",
  children,
}: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${toneClassNames[tone]}`}
    >
      {children}
    </span>
  );
}
