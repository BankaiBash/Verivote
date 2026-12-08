"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { Loader2, Search, ShieldAlert, ShieldCheck } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { StatusPill } from "@/components/ui/status-pill";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import type { AuditBlock, ReceiptResponse, VerifyResponse } from "@/lib/audit-types";

type Phase = "idle" | "verifying" | "done";

const short = (h: string) => (h.length > 16 ? `${h.slice(0, 8)}…${h.slice(-6)}` : h);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function BlockCard({
  block,
  state,
  highlighted,
}: {
  block: AuditBlock;
  state: "pending" | "checking" | "ok" | "bad" | "untrusted";
  highlighted: boolean;
}) {
  const styles = {
    pending: "border-line",
    checking: "border-ink",
    ok: "border-verified/40",
    bad: "border-danger bg-danger/5",
    untrusted: "border-line opacity-40",
  }[state];
  return (
    <motion.div
      id={`block-${block.index}`}
      layout
      animate={{ scale: state === "checking" ? 1.01 : 1 }}
      className={cn(
        "rounded-lg border bg-slate p-4 transition-colors",
        styles,
        highlighted && "ring-1 ring-ink ring-offset-2 ring-offset-obsidian",
      )}
    >
      <div className="mb-3 flex items-center justify-between">
        <span className="font-mono text-[11px] uppercase tracking-widest text-faint">
          Block #{block.index}
        </span>
        {state === "ok" && <StatusPill status="verified" label="Valid" />}
        {state === "bad" && <StatusPill status="failed" label="Corrupted" />}
        {state === "checking" && <StatusPill status="pending" label="Checking" />}
        {state === "pending" && <StatusPill status="unverified" />}
        {state === "untrusted" && <StatusPill status="unverified" label="Untrusted" />}
      </div>
      <dl className="space-y-1.5 font-mono text-xs">
        <div className="flex justify-between gap-4">
          <dt className="text-faint">time</dt>
          <dd>{new Date(block.createdAt).toISOString().replace("T", " ").slice(0, 23)}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-faint">prev</dt>
          <dd title={block.previousHash} className="text-muted">{short(block.previousHash)}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-faint">hash</dt>
          <dd title={block.currentHash} className={state === "bad" ? "text-danger" : "text-ink"}>
            {short(block.currentHash)}
          </dd>
        </div>
      </dl>
    </motion.div>
  );
}

const Connector = ({ ok }: { ok: boolean }) => (
  <div className="flex justify-center" aria-hidden>
    <span className={cn("h-5 w-px transition-colors duration-300", ok ? "bg-verified/60" : "bg-line")} />
  </div>
);

export function AuditExplorer() {
  const params = useSearchParams();
  const { toast } = useToast();
  const [data, setData] = useState<VerifyResponse | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [checked, setChecked] = useState(0);
  const run = useRef(0);

  const [query, setQuery] = useState(params.get("receipt") ?? "");
  const [searching, setSearching] = useState(false);
  const [receipt, setReceipt] = useState<ReceiptResponse | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/audit/verify", { cache: "no-store" });
    if (!res.ok) throw new Error("Could not load ledger.");
    return (await res.json()) as VerifyResponse;
  }, []);

  useEffect(() => {
    load()
      .then(setData)
      .catch((e: Error) => {
        setLoadError(e.message);
        toast(e.message, "error");
      });
  }, [load, toast]);

  const search = useCallback(async (raw: string) => {
    const hash = raw.trim().toLowerCase();
    setReceipt(null);
    setSearchError(null);
    if (!/^[0-9a-f]{64}$/.test(hash)) {
      setSearchError("A receipt hash is 64 hexadecimal characters.");
      return;
    }
    setSearching(true);
    try {
      const res = await fetch(`/api/audit/receipt?hash=${hash}`, { cache: "no-store" });
      const body = await res.json();
      if (!res.ok) setSearchError(body.error ?? "Search failed.");
      else setReceipt(body);
    } catch {
      setSearchError("Search failed.");
      toast("Search failed. Check your connection.", "error");
    } finally {
      setSearching(false);
    }
  }, [toast]);

  // Deep link from the receipt modal.
  const initial = params.get("receipt");
  useEffect(() => {
    // Deep-link search: resets the result panel then queries the API.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (initial) search(initial);
  }, [initial, search]);

  useEffect(() => {
    if (receipt?.found) {
      document.getElementById(`block-${receipt.index}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [receipt, data]);

  async function verify() {
    const id = ++run.current;
    setPhase("verifying");
    setChecked(0);
    try {
      const fresh = await load();
      if (id !== run.current) return;
      setData(fresh);
      const stopAt = fresh.brokenAt ?? fresh.total;
      const delay = Math.min(160, 2500 / Math.max(fresh.total, 1));
      for (let i = 0; i <= stopAt; i++) {
        if (id !== run.current) return;
        setChecked(i + 1);
        await sleep(delay);
      }
      setPhase("done");
    } catch {
      setLoadError("Verification failed.");
      toast("Verification failed. Please try again.", "error");
      setPhase("idle");
    }
  }

  const blocks = data?.blocks ?? [];

  function stateOf(i: number): "pending" | "checking" | "ok" | "bad" | "untrusted" {
    if (phase === "idle") return "pending";
    const broken = data?.brokenAt ?? null;
    if (broken !== null && i > broken) return phase === "done" || i < checked ? "untrusted" : "pending";
    if (broken !== null && i === broken) return i < checked ? (phase === "done" ? "bad" : "checking") : "pending";
    if (i < checked - (phase === "verifying" ? 1 : 0)) return "ok";
    if (phase === "verifying" && i === checked - 1) return "checking";
    return phase === "done" ? "ok" : "pending";
  }

  const done = phase === "done" && data;

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
      <section aria-label="Ledger chain">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-medium">{data?.election?.title ?? "Ledger"}</h2>
            <p className="mt-1 font-mono text-xs text-faint">{data?.total ?? 0} blocks</p>
          </div>
          <button
            onClick={verify}
            disabled={phase === "verifying" || !data || data.total === 0}
            className="inline-flex items-center gap-2 rounded bg-ink px-4 py-2.5 text-sm font-medium text-obsidian transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {phase === "verifying" ? <Loader2 size={14} className="animate-spin" /> : <ShieldCheck size={14} />}
            Verify Chain Integrity
          </button>
        </div>

        {done && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            role="status"
            className={cn(
              "mb-5 flex items-start gap-3 rounded-lg border p-4",
              data.valid ? "border-verified/40 bg-verified-dim" : "border-danger/50 bg-danger/10",
            )}
          >
            {data.valid ? (
              <ShieldCheck className="mt-0.5 text-verified" size={18} />
            ) : (
              <ShieldAlert className="mt-0.5 text-danger" size={18} />
            )}
            <div>
              <p className={cn("text-sm font-semibold", data.valid ? "text-verified" : "text-danger")}>
                {data.valid ? "100% Tamper-Free" : `Chain broken at block #${data.brokenAt}`}
              </p>
              <p className="mt-1 text-xs text-muted">
                {data.valid
                  ? `All ${data.total} blocks recomputed and linked correctly.`
                  : data.reason}
              </p>
            </div>
          </motion.div>
        )}

        {loadError && <p role="alert" className="mb-4 text-sm text-danger">{loadError}</p>}

        {!data && !loadError && (
          <div className="space-y-3" aria-busy="true" aria-label="Loading ledger">
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28 w-full" />)}
          </div>
        )}

        {data && data.total === 0 ? (
          <Card className="border-dashed">
            <CardBody className="py-16 text-center text-sm text-muted">
              Ledger is empty. Blocks appear here as ballots are cast.
            </CardBody>
          </Card>
        ) : data ? (
          <div className="max-h-[640px] overflow-y-auto pr-1">
            <div className="rounded-lg border border-dashed border-line px-4 py-3 text-center font-mono text-[11px] uppercase tracking-widest text-faint">
              GENESIS_BLOCK
            </div>
            {blocks.map((b) => {
              const s = stateOf(b.index);
              return (
                <div key={b.index}>
                  <Connector ok={s === "ok" || s === "checking"} />
                  <BlockCard
                    block={b}
                    state={s}
                    highlighted={receipt?.found === true && receipt.index === b.index}
                  />
                </div>
              );
            })}
          </div>
        ) : null}
      </section>

      <aside>
        <Card className="lg:sticky lg:top-20">
          <CardHeader
            title="Verify your receipt"
            description="Paste your receipt hash to confirm your ballot is in the ledger."
          />
          <CardBody>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                search(query);
              }}
              className="space-y-3"
            >
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                spellCheck={false}
                placeholder="64-character receipt hash"
                aria-label="Receipt hash"
                className="w-full rounded border border-line bg-obsidian px-3 py-2.5 font-mono text-xs text-ink placeholder:text-faint focus:border-faint focus:outline-none"
              />
              <button
                type="submit"
                disabled={searching || !query.trim()}
                className="inline-flex w-full items-center justify-center gap-2 rounded border border-line px-4 py-2 text-sm transition-colors hover:border-faint disabled:opacity-50"
              >
                {searching ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
                Search ledger
              </button>
            </form>

            {searchError && <p role="alert" className="mt-3 text-sm text-danger">{searchError}</p>}

            {receipt && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 space-y-3"
                role="status"
              >
                {receipt.found ? (
                  <>
                    <StatusPill status="verified" label="Found in ledger" />
                    <dl className="space-y-1.5 font-mono text-xs">
                      <div className="flex justify-between"><dt className="text-faint">block</dt><dd>#{receipt.index}</dd></div>
                      <div className="flex justify-between"><dt className="text-faint">hash</dt><dd>{short(receipt.currentHash)}</dd></div>
                      <div className="flex justify-between gap-3"><dt className="text-faint">time</dt><dd>{receipt.createdAt.replace("T", " ").slice(0, 23)}</dd></div>
                    </dl>
                    <p className="text-xs text-muted">Your selection is not shown or recoverable from the ledger.</p>
                  </>
                ) : (
                  <>
                    <StatusPill status="failed" label="Not found" />
                    <p className="text-xs text-muted">No ballot matches this receipt hash.</p>
                  </>
                )}
              </motion.div>
            )}
          </CardBody>
        </Card>
      </aside>
    </div>
  );
}
