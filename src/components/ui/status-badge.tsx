import type { ReactNode } from "react";
import { Badge } from "@/components/ui/shadcn/badge";

export type StatusBadgeTone =
  | "success"
  | "warning"
  | "danger"
  | "neutral"
  | "accent";

const toneConfig = {
  success: {
    variant: "outline",
    className: "border-success/30 bg-success/10 text-success",
  },
  warning: {
    variant: "outline",
    className: "border-warning/30 bg-warning/10 text-warning",
  },
  danger: { variant: "destructive", className: "" },
  neutral: { variant: "outline", className: "text-muted-foreground" },
  accent: { variant: "secondary", className: "" },
} as const satisfies Record<
  StatusBadgeTone,
  {
    variant: "default" | "secondary" | "destructive" | "outline";
    className: string;
  }
>;

type StatusBadgeProps = {
  tone?: StatusBadgeTone;
  children: ReactNode;
};

export function StatusBadge({
  tone = "neutral",
  children,
}: StatusBadgeProps) {
  const config = toneConfig[tone];

  return (
    <Badge variant={config.variant} className={config.className}>
      {children}
    </Badge>
  );
}
