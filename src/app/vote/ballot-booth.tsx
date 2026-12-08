"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { HashDisplay } from "@/components/ui/hash-display";
import { Skeleton } from "@/components/ui/skeleton";
import { SlideToConfirm } from "@/components/ui/slide-to-confirm";
import { useToast } from "@/components/ui/toast";
import { ReceiptModal } from "@/components/receipt-modal";
import { cn } from "@/lib/cn";

type Candidate = {
  id: string;
  name: string;
  party: string | null;
  manifesto: string | null;
  avatarUrl: string | null;
};

export function BallotBooth({
  token,
  onSpent,
}: {
  token: string;
  /** Called once the ballot is cast, so the parent can hide the spent token. */
  onSpent: () => void;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [candidates, setCandidates] = useState<Candidate[] | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{ hash: string; timestamp: string } | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    fetch("/api/elections/active")
      .then((r) => r.json())
      .then((d) => {
        if (d.election) setCandidates(d.election.candidates);
        else {
          setError(d.error ?? "No election is open.");
          setCandidates([]);
        }
      })
      .catch(() => {
        setError("Could not load candidates.");
        toast("Could not load candidates.", "error");
        setCandidates([]);
      });
  }, [toast]);

  async function cast() {
    if (!selected || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/votes/cast", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, candidateId: selected }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not cast ballot.");
      setReceipt({ hash: data.receiptHash, timestamp: data.timestamp });
      setModalOpen(true);
      onSpent();
      toast("Ballot sealed into the ledger.", "success");
    } catch (e) {
      const message = e instanceof Error ? e.message : "Could not cast ballot.";
      setError(message);
      toast(message, "error");
    } finally {
      setBusy(false);
    }
  }

  if (receipt) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-sm text-verified">
          <ShieldCheck size={16} /> Your ballot has been cast.
        </div>
        <HashDisplay label="Your receipt hash" value={receipt.hash} full />
        <div className="flex flex-col gap-2 sm:flex-row">
          <Link
            href={`/audit?receipt=${receipt.hash}`}
            className="flex-1 rounded bg-ink px-4 py-2.5 text-center text-sm font-medium text-obsidian hover:opacity-90"
          >
            Verify in Audit Ledger
          </Link>
          <Link href="/results" className="rounded border border-line px-4 py-2.5 text-center text-sm hover:border-faint">
            Live results
          </Link>
        </div>
        <AnimatePresence>
          {modalOpen && (
            <ReceiptModal
              receiptHash={receipt.hash}
              timestamp={receipt.timestamp}
              onVerify={() => router.push(`/audit?receipt=${receipt.hash}`)}
              onClose={() => setModalOpen(false)}
            />
          )}
        </AnimatePresence>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <fieldset className="space-y-3" disabled={busy}>
        <legend className="mb-3 font-mono text-[10px] uppercase tracking-widest text-faint">
          Select one candidate
        </legend>
        {candidates === null &&
          [0, 1, 2].map((i) => <Skeleton key={i} className="h-24 w-full" />)}
        {candidates?.length === 0 && error && (
          <p className="rounded border border-dashed border-line px-4 py-8 text-center text-sm text-muted">{error}</p>
        )}
        {candidates?.map((c, i) => {
          const active = selected === c.id;
          return (
            <motion.label
              key={c.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06 }}
              className="block cursor-pointer"
            >
              <input
                type="radio"
                name="candidate"
                value={c.id}
                checked={active}
                onChange={() => setSelected(c.id)}
                className="peer sr-only"
              />
              <Card
                className={cn(
                  "flex items-start gap-3 p-4 transition-colors peer-focus-visible:outline peer-focus-visible:outline-1 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-verified sm:gap-4",
                  active ? "border-ink bg-obsidian" : "hover:border-faint",
                )}
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-obsidian text-sm font-medium text-muted">
                  {c.name
                    .split(" ")
                    .map((p) => p[0])
                    .slice(0, 2)
                    .join("")}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{c.name}</span>
                  {c.party && <span className="block text-xs text-muted">{c.party}</span>}
                  {c.manifesto && (
                    <span className="mt-2 block text-sm leading-relaxed text-muted">{c.manifesto}</span>
                  )}
                </span>
                <span
                  aria-hidden
                  className={cn(
                    "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors",
                    active ? "border-ink bg-ink text-obsidian" : "border-line",
                  )}
                >
                  {active && <Check size={12} strokeWidth={3} />}
                </span>
              </Card>
            </motion.label>
          );
        })}
      </fieldset>

      {error && candidates && candidates.length > 0 && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      <SlideToConfirm onConfirm={cast} disabled={!selected || !candidates?.length} busy={busy} />
      <p className="text-center text-xs text-faint">
        Casting is final. Your choice is not linked to your identity. Keyboard: focus the handle and press Enter.
      </p>
    </div>
  );
}
