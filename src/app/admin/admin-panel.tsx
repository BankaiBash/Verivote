"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Lock, Plus, TriangleAlert } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatusPill } from "@/components/ui/status-pill";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { useRole } from "@/components/role-context";
import { cn } from "@/lib/cn";

type Candidate = { id: string; name: string; party: string | null; manifesto: string | null; avatarUrl: string | null };
type Election = {
  id: string; title: string; description: string; status: "DRAFT" | "ACTIVE" | "CLOSED";
  startsAt: string; endsAt: string; candidates: Candidate[]; _count: { ledger: number };
};

const input =
  "w-full rounded border border-line bg-obsidian px-3 py-2 text-sm text-ink placeholder:text-faint focus:border-faint focus:outline-none disabled:opacity-50";
const btn = "rounded border border-line px-3 py-1.5 text-xs transition-colors hover:border-faint disabled:opacity-50";
const btnPrimary = "rounded bg-ink px-3 py-1.5 text-xs font-medium text-obsidian hover:opacity-90 disabled:opacity-50";

const toLocal = (iso: string) => {
  const d = new Date(iso);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};
const fmt = (iso: string) => new Date(iso).toLocaleString();

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs text-muted">{label}</span>
      {children}
    </label>
  );
}

type Api = (path: string, method: string, body?: unknown) => Promise<{ ok: boolean; data: Record<string, unknown> }>;

function ElectionForm({
  initial, locked, onSubmit, onCancel, submitLabel,
}: {
  initial?: Election;
  locked?: boolean; // only description / end time editable
  onSubmit: (v: { title: string; description: string; startsAt: string; endsAt: string }) => Promise<void>;
  onCancel?: () => void;
  submitLabel: string;
}) {
  const now = new Date();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [startsAt, setStartsAt] = useState(toLocal(initial?.startsAt ?? now.toISOString()));
  const [endsAt, setEndsAt] = useState(toLocal(initial?.endsAt ?? new Date(now.getTime() + 7 * 864e5).toISOString()));
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        await onSubmit({
          title, description,
          startsAt: new Date(startsAt).toISOString(),
          endsAt: new Date(endsAt).toISOString(),
        });
        setBusy(false);
      }}
    >
      <Field label="Title"><input className={input} required maxLength={120} value={title} disabled={locked} onChange={(e) => setTitle(e.target.value)} /></Field>
      <Field label="Description"><textarea className={input} required maxLength={1000} rows={2} value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Starts"><input type="datetime-local" className={input} required value={startsAt} disabled={locked} onChange={(e) => setStartsAt(e.target.value)} /></Field>
        <Field label="Ends"><input type="datetime-local" className={input} required value={endsAt} onChange={(e) => setEndsAt(e.target.value)} /></Field>
      </div>
      <div className="flex gap-2">
        <button className={btnPrimary} disabled={busy}>{submitLabel}</button>
        {onCancel && <button type="button" className={btn} onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

function CandidateForm({
  initial, onSubmit, onCancel,
}: {
  initial?: Candidate;
  onSubmit: (v: { name: string; party: string; manifesto: string }) => Promise<boolean>;
  onCancel?: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [party, setParty] = useState(initial?.party ?? "");
  const [manifesto, setManifesto] = useState(initial?.manifesto ?? "");
  return (
    <form
      className="space-y-2 rounded border border-line bg-obsidian p-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await onSubmit({ name, party, manifesto }) && !initial) {
          setName(""); setParty(""); setManifesto("");
        }
      }}
    >
      <div className="grid gap-2 sm:grid-cols-2">
        <input className={input} required maxLength={100} placeholder="Name" aria-label="Candidate name" value={name} onChange={(e) => setName(e.target.value)} />
        <input className={input} maxLength={100} placeholder="Party (optional)" aria-label="Candidate party" value={party} onChange={(e) => setParty(e.target.value)} />
      </div>
      <input className={input} maxLength={500} placeholder="Manifesto (optional)" aria-label="Candidate manifesto" value={manifesto} onChange={(e) => setManifesto(e.target.value)} />
      <div className="flex gap-2">
        <button className={btnPrimary}>{initial ? "Save" : "Add candidate"}</button>
        {onCancel && <button type="button" className={btn} onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

function ElectionCard({ e, api, reload, notify }: { e: Election; api: Api; reload: () => Promise<void>; notify: (m: string | null) => void }) {
  const [editing, setEditing] = useState(false);
  const [editingCand, setEditingCand] = useState<string | null>(null);
  const draft = e.status === "DRAFT";

  async function run(path: string, method: string, body?: unknown) {
    notify(null);
    const r = await api(path, method, body);
    if (!r.ok) notify(String(r.data.error ?? "Request failed"));
    else await reload();
    return r.ok;
  }

  const pill = e.status === "ACTIVE" ? <StatusPill status="verified" label="Active" />
    : e.status === "DRAFT" ? <StatusPill status="unverified" label="Draft" />
    : <StatusPill status="pending" label="Closed" />;

  return (
    <Card>
      <CardHeader
        title={e.title}
        description={`${fmt(e.startsAt)} → ${fmt(e.endsAt)} · ${e._count.ledger} ballots`}
        action={pill}
      />
      <CardBody className="space-y-4">
        {!editing ? (
          <p className="text-sm text-muted">{e.description}</p>
        ) : (
          <ElectionForm
            initial={e} locked={!draft} submitLabel="Save changes" onCancel={() => setEditing(false)}
            onSubmit={async (v) => {
              const body = draft ? v : { description: v.description, endsAt: v.endsAt };
              if (await run(`/api/admin/elections/${e.id}`, "PATCH", body)) setEditing(false);
            }}
          />
        )}

        <div className="flex flex-wrap gap-2">
          {e.status !== "CLOSED" && !editing && <button className={btn} onClick={() => setEditing(true)}>Edit</button>}
          {draft && <button className={btnPrimary} onClick={() => run(`/api/admin/elections/${e.id}/status`, "POST", { status: "ACTIVE" })}>Activate</button>}
          {e.status === "ACTIVE" && <button className={btnPrimary} onClick={() => run(`/api/admin/elections/${e.id}/status`, "POST", { status: "CLOSED" })}>Close election</button>}
        </div>

        <div>
          <p className="mb-2 font-mono text-[10px] uppercase tracking-widest text-faint">Candidates ({e.candidates.length})</p>
          <ul className="space-y-2">
            {e.candidates.map((c) =>
              editingCand === c.id ? (
                <li key={c.id}>
                  <CandidateForm
                    initial={c} onCancel={() => setEditingCand(null)}
                    onSubmit={async (v) => {
                      const ok = await run(`/api/admin/candidates/${c.id}`, "PATCH", v);
                      if (ok) setEditingCand(null);
                      return ok;
                    }}
                  />
                </li>
              ) : (
                <li key={c.id} className="flex items-center justify-between gap-3 rounded border border-line px-3 py-2">
                  <span className="min-w-0 text-sm">
                    {c.name} {c.party && <span className="text-muted">· {c.party}</span>}
                  </span>
                  {draft && (
                    <span className="flex shrink-0 gap-2">
                      <button className={btn} onClick={() => setEditingCand(c.id)}>Edit</button>
                      <button className={cn(btn, "hover:border-danger hover:text-danger")} onClick={() => confirm(`Delete ${c.name}?`) && run(`/api/admin/candidates/${c.id}`, "DELETE")}>Delete</button>
                    </span>
                  )}
                </li>
              ),
            )}
          </ul>
          {draft ? (
            <div className="mt-3">
              <CandidateForm onSubmit={(v) => run(`/api/admin/elections/${e.id}/candidates`, "POST", v)} />
            </div>
          ) : (
            <p className="mt-2 text-xs text-faint">Candidates are locked once an election is activated.</p>
          )}
        </div>
      </CardBody>
    </Card>
  );
}

function TamperPanel({ api, notify, reload }: { api: Api; notify: (m: string | null) => void; reload: () => Promise<void> }) {
  const [msg, setMsg] = useState<{ kind: "tamper" | "restore" | "reset"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function act(kind: "tamper" | "restore" | "reset") {
    if (kind === "tamper" && !confirm("This deliberately corrupts one ledger row for demo purposes. Continue?")) return;
    if (kind === "reset" && !confirm("Reset demo data? This wipes everything and re-seeds the demo elections and votes.")) return;
    setBusy(true);
    notify(null);
    setMsg(null);
    const path = { tamper: "/api/admin/tamper", restore: "/api/admin/tamper/restore", reset: "/api/admin/demo/reset" }[kind];
    const r = await api(path, "POST", kind === "reset" ? undefined : {});
    setBusy(false);
    if (!r.ok) return notify(String(r.data.error ?? "Request failed"));
    setMsg({
      kind,
      text:
        kind === "tamper"
          ? `Block #${r.data.tamperedBlock} was modified without updating its hash.`
          : kind === "restore"
            ? `Restored ${r.data.restored} block(s)${r.data.unrecoverable ? `; ${r.data.unrecoverable} could not be recovered` : ""}.`
            : `Demo data reset: ${r.data.elections} elections, ${r.data.votes} votes, ${r.data.voters} voters.`,
    });
    if (kind === "reset") await reload();
  }

  return (
    <Card className="border-danger/30">
      <CardHeader
        title="Tamper simulation"
        description="Portfolio demo only. Never available in a real election."
        action={<Badge tone="danger" mono>Demo</Badge>}
      />
      <CardBody className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <button disabled={busy} onClick={() => act("tamper")} className="inline-flex items-center justify-center gap-2 rounded border border-danger/50 bg-danger/10 px-3 py-2 text-sm text-danger transition-colors hover:bg-danger/20 disabled:opacity-50">
            <TriangleAlert size={14} /> Simulate Tamper Attack
          </button>
          <button disabled={busy} onClick={() => act("restore")} className={cn(btn, "px-3 py-2 text-sm")}>Restore Clean Chain</button>
          <button disabled={busy} onClick={() => act("reset")} className={cn(btn, "px-3 py-2 text-sm text-muted sm:ml-auto")}>Reset demo data</button>
        </div>
        <AnimatePresence>
          {msg && (
            <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded border border-line bg-obsidian p-3 text-sm" role="status">
              <p>{msg.text}</p>
              {msg.kind === "tamper" && (
                <p className="mt-2 text-muted">
                  Now visit{" "}
                  <Link href="/audit" className="text-ink underline underline-offset-2">/audit</Link>{" "}
                  and click <strong className="font-medium text-ink">Verify Chain Integrity</strong> to watch the system catch it.
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </CardBody>
    </Card>
  );
}

export function AdminPanel() {
  const { role, hydrated } = useRole();
  const { toast } = useToast();
  const [key, setKey] = useState<string | null>(null);
  const [keyInput, setKeyInput] = useState("");
  const [keyChecked, setKeyChecked] = useState(false);
  const [elections, setElections] = useState<Election[] | null>(null);
  const [error, setErrorState] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const setError = useCallback(
    (m: string | null) => {
      setErrorState(m);
      if (m) toast(m, "error");
    },
    [toast],
  );

  // Demo Admin: restore a saved key, or obtain one from demo mode with no typing.
  useEffect(() => {
    if (!hydrated || role !== "admin" || key) return;
    let cancelled = false;
    (async () => {
      const saved = sessionStorage.getItem("verivote-admin-key");
      if (saved) {
        if (!cancelled) setKey(saved);
      } else {
        const res = await fetch("/api/demo/admin-key", { cache: "no-store" }).catch(() => null);
        if (res?.ok) {
          const { key: demoKey } = await res.json();
          sessionStorage.setItem("verivote-admin-key", demoKey);
          if (!cancelled) setKey(demoKey);
        }
      }
      if (!cancelled) setKeyChecked(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [hydrated, role, key]);

  const api: Api = useCallback(
    async (path, method, body) => {
      try {
        const res = await fetch(path, {
          method,
          headers: { "Content-Type": "application/json", "x-admin-key": key ?? "" },
          body: body === undefined ? undefined : JSON.stringify(body),
        });
        const data = await res.json().catch(() => ({}));
        if (res.status === 401) {
          sessionStorage.removeItem("verivote-admin-key");
          setKey(null);
        }
        return { ok: res.ok, data };
      } catch {
        return { ok: false, data: { error: "Network error. Check your connection." } };
      }
    },
    [key],
  );

  const reload = useCallback(async () => {
    const r = await api("/api/admin/elections", "GET");
    if (r.ok) setElections(r.data.elections as Election[]);
    else if (r.data.error) setError(String(r.data.error));
  }, [api, setError]);

  useEffect(() => {
    // Data fetch on mount/auth change; state is set when the request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (key && role === "admin") void reload();
  }, [key, role, reload]);

  if (!hydrated) return <Skeleton className="h-48 w-full" />;

  if (role !== "admin") {
    return (
      <Card className="border-dashed">
        <CardBody className="flex flex-col items-center py-20 text-center">
          <Lock size={20} className="mb-4 text-muted" />
          <h2 className="font-medium">Admin role required</h2>
          <p className="mt-2 max-w-sm text-sm text-muted">Switch the Demo Role in the top bar to Admin to continue.</p>
        </CardBody>
      </Card>
    );
  }

  if (!key && !keyChecked) return <Skeleton className="h-48 w-full" />;

  if (!key) {
    return (
      <Card className="mx-auto max-w-sm">
        <CardHeader title="Admin access key" description="Required by the admin API." />
        <CardBody>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              sessionStorage.setItem("verivote-admin-key", keyInput);
              setErrorState(null);
              setKey(keyInput);
            }}
          >
            <label className="block">
              <span className="sr-only">Admin key</span>
              <input type="password" className={input} value={keyInput} onChange={(e) => setKeyInput(e.target.value)} placeholder="ADMIN_KEY" autoFocus />
            </label>
            {error && <p role="alert" className="text-sm text-danger">{error}</p>}
            <button className={cn(btnPrimary, "w-full py-2")} disabled={!keyInput}>Unlock</button>
          </form>
        </CardBody>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {error && <p role="alert" className="rounded border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}

      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium">Elections</h2>
        <button className={cn(btn, "inline-flex items-center gap-1.5")} onClick={() => setCreating((v) => !v)} aria-expanded={creating}>
          <Plus size={13} /> New election
        </button>
      </div>

      <AnimatePresence>
        {creating && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <Card>
              <CardHeader title="Create election" description="Starts as a draft. Add candidates, then activate." />
              <CardBody>
                <ElectionForm
                  submitLabel="Create draft" onCancel={() => setCreating(false)}
                  onSubmit={async (v) => {
                    setErrorState(null);
                    const r = await api("/api/admin/elections", "POST", v);
                    if (!r.ok) setError(String(r.data.error ?? "Failed"));
                    else { setCreating(false); toast("Draft election created.", "success"); await reload(); }
                  }}
                />
              </CardBody>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {elections === null && (
        <div className="space-y-4" aria-busy="true" aria-label="Loading elections">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      )}
      {elections?.length === 0 && <Card className="border-dashed"><CardBody className="py-12 text-center text-sm text-muted">No elections yet.</CardBody></Card>}
      {elections?.map((e) => <ElectionCard key={e.id} e={e} api={api} reload={reload} notify={setError} />)}

      <TamperPanel api={api} notify={setError} reload={reload} />
    </div>
  );
}

