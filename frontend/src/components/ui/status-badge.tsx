import type { IntentView } from "@/domain/api";

const styles: Record<IntentView["status"], { label: string; className: string }> = {
  open: { label: "Awaiting payment", className: "bg-brand-tint text-brand-pressed" },
  processing: { label: "Confirming on chain", className: "bg-warning-tint text-warning" },
  succeeded: { label: "Paid", className: "bg-success-tint text-success" },
  expired: { label: "Expired", className: "bg-canvas text-muted ring-1 ring-line" },
  cancelled: { label: "Cancelled", className: "bg-canvas text-muted ring-1 ring-line" },
};

export function StatusBadge({ status }: { status: IntentView["status"] }) {
  const { label, className } = styles[status];
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${className}`}>
      {label}
    </span>
  );
}
