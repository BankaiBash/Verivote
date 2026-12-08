import { cn } from "@/lib/cn";

export type Status = "verified" | "pending" | "unverified" | "failed";

const config: Record<Status, { label: string; dot: string; text: string; border: string }> = {
  verified: { label: "Verified", dot: "bg-verified", text: "text-verified", border: "border-verified/30" },
  pending: { label: "Pending", dot: "bg-warn", text: "text-warn", border: "border-warn/30" },
  unverified: { label: "Unverified", dot: "bg-faint", text: "text-muted", border: "border-line" },
  failed: { label: "Failed", dot: "bg-danger", text: "text-danger", border: "border-danger/30" },
};

export function StatusPill({
  status,
  label,
  className,
}: {
  status: Status;
  label?: string;
  className?: string;
}) {
  const c = config[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full border bg-obsidian px-2.5 py-1 text-xs font-medium",
        c.border,
        c.text,
        className,
      )}
    >
      <span className="relative flex h-1.5 w-1.5">
        {status === "pending" && (
          <span className={cn("absolute inset-0 animate-ping rounded-full opacity-60", c.dot)} />
        )}
        <span className={cn("relative h-1.5 w-1.5 rounded-full", c.dot)} />
      </span>
      {label ?? c.label}
    </span>
  );
}
