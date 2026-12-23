import { StatusBadge, type StatusBadgeTone } from "@/components/ui/status-badge";

const statusConfig = {
  draft: { label: "Draft", tone: "warning" },
  active: { label: "Active", tone: "success" },
  archived: { label: "Archived", tone: "neutral" },
} as const satisfies Record<
  "draft" | "active" | "archived",
  { label: string; tone: StatusBadgeTone }
>;

export function ProductStatusBadge({
  status,
}: {
  status: "draft" | "active" | "archived";
}) {
  const config = statusConfig[status];

  return <StatusBadge tone={config.tone}>{config.label}</StatusBadge>;
}
