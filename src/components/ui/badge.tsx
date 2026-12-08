import { cn } from "@/lib/cn";

type Tone = "neutral" | "verified" | "warn" | "danger";

const tones: Record<Tone, string> = {
  neutral: "border-line text-muted",
  // Emerald is reserved strictly for verified cryptographic states.
  verified: "border-verified/30 bg-verified-dim text-verified",
  warn: "border-warn/30 bg-warn/10 text-warn",
  danger: "border-danger/30 bg-danger/10 text-danger",
};

export function Badge({
  tone = "neutral",
  mono,
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { tone?: Tone; mono?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] font-medium leading-none",
        mono && "font-mono uppercase tracking-wider",
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}
