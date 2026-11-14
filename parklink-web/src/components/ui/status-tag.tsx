import { Tag } from "antd";

type TagColor = "success" | "processing" | "warning" | "error" | "default";

/** One colour per meaning, so a status looks the same on every page. */
const STATUS_COLORS: Record<string, TagColor> = {
  ACTIVE: "success",
  PAID: "success",
  COMPLETED: "success",
  RESOLVED: "success",
  APPROVED: "success",
  DELIVERED: "success",
  READ: "success",
  ENTERED: "success",

  PROCESSING: "processing",
  UPCOMING: "processing",
  SENT: "processing",
  REGISTERED: "processing",
  DRIVER_NOTIFIED: "processing",
  DRIVER_RESPONDED: "processing",

  PENDING: "warning",
  AVAILABLE: "warning",
  OPEN: "warning",
  DRAFT: "warning",
  MANUAL_VERIFICATION: "warning",

  REPORTED: "error",
  REJECTED: "error",
  FAILED: "error",
  CANCELLED: "error",
  ESCALATED: "error",
};

const LABEL_OVERRIDES: Record<string, string> = {
  AVAILABLE: "Ready to use",
  REPORTED: "Reported lost",
};

/** "IN_PROGRESS" -> "In progress". */
export const statusLabel = (status: string) =>
  LABEL_OVERRIDES[status] ?? status.charAt(0) + status.slice(1).toLowerCase().replace(/_/g, " ");

interface StatusTagProps {
  /** A backend status enum value, e.g. "PAID". */
  status: string;
  /** Overrides the derived label. */
  label?: string;
  className?: string;
}

export function StatusTag({ status, label, className }: StatusTagProps) {
  return (
    <Tag color={STATUS_COLORS[status] ?? "default"} className={className ?? "!m-0"}>
      {label ?? statusLabel(status)}
    </Tag>
  );
}

const SEVERITY_COLORS: Record<string, TagColor> = {
  LOW: "success",
  MEDIUM: "warning",
  HIGH: "error",
  CRITICAL: "error",
};

/** Incident severity, coloured from calm (low) to urgent (high, critical). */
export function SeverityTag({ severity, className }: { severity: string; className?: string }) {
  return (
    <Tag color={SEVERITY_COLORS[severity] ?? "default"} className={className ?? "!m-0"}>
      {statusLabel(severity)}
    </Tag>
  );
}
