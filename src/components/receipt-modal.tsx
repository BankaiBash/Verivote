"use client";

import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { ShieldCheck } from "lucide-react";
import { HashDisplay } from "@/components/ui/hash-display";
import { StatusPill } from "@/components/ui/status-pill";

const FOCUSABLE = 'button, [href], input, [tabindex]:not([tabindex="-1"])';

export function ReceiptModal({
  receiptHash,
  timestamp,
  onVerify,
  onClose,
}: {
  receiptHash: string;
  timestamp: string;
  onVerify: () => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    const prevFocus = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
      prevFocus?.focus?.();
    };
  }, []);

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") return onClose();
    if (e.key !== "Tab" || !dialog.current) return;
    // Keep focus inside the dialog.
    const items = Array.from(dialog.current.querySelectorAll<HTMLElement>(FOCUSABLE));
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-obsidian/80 p-4 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onKeyDown={onKeyDown}
    >
      <motion.div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="receipt-title"
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12 }}
        transition={{ type: "spring", stiffness: 380, damping: 32 }}
        className="my-auto w-full max-w-md rounded-lg border border-verified/30 bg-slate p-5 sm:p-6"
      >
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.15, type: "spring", stiffness: 300, damping: 18 }}
          className="mb-5 flex h-12 w-12 items-center justify-center rounded-full border border-verified/40 bg-verified-dim text-verified"
        >
          <ShieldCheck size={22} />
        </motion.div>
        <h2 id="receipt-title" className="text-lg font-semibold tracking-tight">
          Ballot recorded
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Your vote was sealed into the ledger. Save this receipt: it proves inclusion without revealing
          your choice.
        </p>
        <motion.div
          className="mt-5 space-y-4"
          initial="hidden"
          animate="show"
          variants={{ show: { transition: { staggerChildren: 0.12, delayChildren: 0.3 } } }}
        >
          <motion.div variants={{ hidden: { opacity: 0, y: 6 }, show: { opacity: 1, y: 0 } }}>
            <HashDisplay label="Receipt hash" value={receiptHash} full />
          </motion.div>
          <motion.div
            variants={{ hidden: { opacity: 0, y: 6 }, show: { opacity: 1, y: 0 } }}
            className="flex flex-wrap items-center justify-between gap-2"
          >
            <span className="font-mono text-xs text-faint">{timestamp}</span>
            <StatusPill status="verified" label="Sealed" />
          </motion.div>
        </motion.div>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <button
            autoFocus
            onClick={onVerify}
            className="flex-1 rounded bg-ink px-4 py-2.5 text-sm font-medium text-obsidian transition-opacity hover:opacity-90"
          >
            Verify in Audit Ledger
          </button>
          <button
            onClick={onClose}
            className="rounded border border-line px-4 py-2.5 text-sm transition-colors hover:border-faint"
          >
            Close
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
