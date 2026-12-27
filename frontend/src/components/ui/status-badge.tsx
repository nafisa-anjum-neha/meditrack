import { Badge, type badgeVariants } from "./badge";
import type { VariantProps } from "class-variance-authority";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const STATUS_MAP: Record<string, { label: string; variant: BadgeVariant }> = {
  /* appointment */
  SCHEDULED: { label: "Scheduled", variant: "info" },
  COMPLETED: { label: "Completed", variant: "success" },
  CANCELLED: { label: "Cancelled", variant: "destructive" },
  NO_SHOW: { label: "No show", variant: "warning" },
  /* test booking */
  BOOKED: { label: "Booked", variant: "info" },
  SAMPLE_COLLECTED: { label: "Sample collected", variant: "warning" },
  REPORT_READY: { label: "Report ready", variant: "success" },
  REJECTED: { label: "Rejected", variant: "destructive" },
  /* access requests / verification */
  PENDING: { label: "Pending", variant: "warning" },
  APPROVED: { label: "Approved", variant: "success" },
  EXPIRED: { label: "Expired", variant: "secondary" },
  REVOKED: { label: "Revoked", variant: "destructive" },
  /* account */
  ACTIVE: { label: "Active", variant: "success" },
  SUSPENDED: { label: "Suspended", variant: "destructive" },
  /* slots */
  AVAILABLE: { label: "Available", variant: "success" },
  /* records categories */
  LAB_REPORT: { label: "Lab report", variant: "default" },
  PRESCRIPTION: { label: "Prescription", variant: "info" },
  IMAGING: { label: "Imaging", variant: "default" },
  DISCHARGE_SUMMARY: { label: "Discharge summary", variant: "secondary" },
  VACCINATION: { label: "Vaccination", variant: "success" },
  OTHER: { label: "Other", variant: "secondary" },
};

function humanize(value: string): string {
  return value
    .toLowerCase()
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export function StatusBadge({ value }: { value: string }) {
  const entry = STATUS_MAP[value];
  return <Badge variant={entry?.variant ?? "outline"}>{entry?.label ?? humanize(value)}</Badge>;
}

export function statusLabel(value: string): string {
  return STATUS_MAP[value]?.label ?? humanize(value);
}
