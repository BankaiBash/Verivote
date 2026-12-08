"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/cn";
import { useToast } from "./toast";

function truncate(value: string, keep: number) {
  return value.length <= keep * 2 + 1
    ? value
    : `${value.slice(0, keep)}…${value.slice(-keep)}`;
}

export function HashDisplay({
  value,
  label,
  truncateTo = 8,
  full = false,
  className,
}: {
  value: string;
  label?: string;
  /** Characters kept on each side when truncated. */
  truncateTo?: number;
  full?: boolean;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast("Could not copy. Select the text and copy manually.", "error");
    }
  }

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {label && (
        <span className="font-mono text-[10px] uppercase tracking-widest text-faint">
          {label}
        </span>
      )}
      <button
        type="button"
        onClick={copy}
        title="Click to copy"
        aria-label={`Copy ${label ?? "hash"}`}
        className="group inline-flex max-w-full items-center gap-2 rounded border border-line bg-obsidian px-2.5 py-1.5 text-left transition-colors hover:border-faint"
      >
        <span
          className={cn(
            "font-mono text-xs text-ink",
            full ? "break-all" : "truncate",
          )}
        >
          {full ? value : truncate(value, truncateTo)}
        </span>
        <span className="relative h-3.5 w-3.5 shrink-0">
          <AnimatePresence mode="wait" initial={false}>
            {copied ? (
              <motion.span
                key="ok"
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 text-verified"
              >
                <Check size={14} />
              </motion.span>
            ) : (
              <motion.span
                key="copy"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 text-faint group-hover:text-ink"
              >
                <Copy size={14} />
              </motion.span>
            )}
          </AnimatePresence>
        </span>
      </button>
      <span className="sr-only" aria-live="polite">
        {copied ? "Copied to clipboard" : ""}
      </span>
    </div>
  );
}
