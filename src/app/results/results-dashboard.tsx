"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { StatusPill } from "@/components/ui/status-pill";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import type { ResultsSnapshot } from "@/lib/results";

type Conn = "connecting" | "live" | "reconnecting";

export function ResultsDashboard() {
  const [snap, setSnap] = useState<ResultsSnapshot | null>(null);
  const [conn, setConn] = useState<Conn>("connecting");

  const { toast } = useToast();

  useEffect(() => {
    const es = new EventSource("/api/results/stream");
    let dropped = false;
    es.addEventListener("snapshot", (e) => {
      setSnap(JSON.parse((e as MessageEvent).data));
      setConn("live");
      if (dropped) {
        dropped = false;
        toast("Live connection restored.", "success");
      }
    });
    es.onerror = () => {
      setConn("reconnecting"); // EventSource retries automatically
      if (!dropped) {
        dropped = true;
        toast("Live connection lost. Reconnecting…", "error");
      }
    };
    return () => es.close();
  }, [toast]);

  if (!snap) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading live results">
        <div className="grid gap-6 md:grid-cols-3">
          <Skeleton className="h-28" />
          <Skeleton className="h-28 md:col-span-2" />
        </div>
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <Skeleton className="h-72" />
          <Skeleton className="h-72" />
        </div>
      </div>
    );
  }
  if (!snap.election) {
    return (
      <Card className="border-dashed">
        <CardBody className="py-20 text-center text-sm text-muted">No election found.</CardBody>
      </Card>
    );
  }

  const leaderVotes = snap.candidates[0]?.votes ?? 0;
  const chartData = snap.candidates.map((c) => ({ name: c.name, votes: c.votes }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-medium">{snap.election.title}</h2>
          <p className="mt-1 font-mono text-xs text-faint">{snap.election.status}</p>
        </div>
        <StatusPill
          status={conn === "live" ? "verified" : "pending"}
          label={conn === "live" ? "Live" : conn === "connecting" ? "Connecting" : "Reconnecting"}
        />
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Card>
          <CardBody>
            <p className="font-mono text-[10px] uppercase tracking-widest text-faint">Ballots counted</p>
            <motion.p
              key={snap.totalVotes}
              initial={{ opacity: 0.4, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-2 font-mono text-4xl font-semibold tabular-nums"
            >
              {snap.totalVotes}
            </motion.p>
          </CardBody>
        </Card>
        <Card className="md:col-span-2">
          <CardBody>
            <div className="flex items-baseline justify-between">
              <p className="font-mono text-[10px] uppercase tracking-widest text-faint">Turnout</p>
              <p className="font-mono text-sm tabular-nums">
                {snap.turnout.toFixed(1)}%{" "}
                <span className="text-faint">
                  ({snap.totalVotes}/{snap.registered})
                </span>
              </p>
            </div>
            <div
              className="mt-4 h-2 overflow-hidden rounded-full bg-obsidian"
              role="progressbar"
              aria-valuenow={Math.round(snap.turnout)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Voter turnout"
            >
              <motion.div
                className="h-full rounded-full bg-ink"
                animate={{ width: `${snap.turnout}%` }}
                transition={{ type: "spring", stiffness: 120, damping: 20 }}
              />
            </div>
          </CardBody>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card>
          <CardHeader title="Candidate standings" description="Updates as ballots are appended to the ledger." />
          <CardBody>
            <div style={{ height: Math.max(180, chartData.length * 56) }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} layout="vertical" margin={{ left: 8, right: 24 }}>
                  <XAxis type="number" allowDecimals={false} stroke="#71717A" tick={{ fontSize: 11 }} axisLine={{ stroke: "#27272A" }} tickLine={false} />
                  <YAxis type="category" dataKey="name" width={96} stroke="#A1A1AA" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: "rgba(255,255,255,0.04)" }}
                    contentStyle={{ background: "#141418", border: "1px solid #27272A", borderRadius: 6, fontSize: 12 }}
                    itemStyle={{ color: "#F4F4F5" }}
                    labelStyle={{ color: "#A1A1AA" }}
                  />
                  <Bar dataKey="votes" radius={[0, 3, 3, 0]} barSize={22} isAnimationActive animationDuration={500}>
                    {chartData.map((d) => (
                      <Cell key={d.name} fill={d.votes === leaderVotes && leaderVotes > 0 ? "#F4F4F5" : "#52525B"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Ledger activity" description="Anonymized, newest first." />
          <CardBody className="max-h-[420px] overflow-hidden">
            {snap.recent.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted">No blocks yet.</p>
            ) : (
              <ul className="space-y-2.5">
                <AnimatePresence initial={false}>
                  {snap.recent.map((r) => (
                    <motion.li
                      key={r.currentHash}
                      layout
                      initial={{ opacity: 0, x: -12 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0 }}
                      className="border-b border-line pb-2.5 font-mono text-xs last:border-0"
                    >
                      <span className="text-verified">●</span>{" "}
                      New verified block #{r.index} appended •{" "}
                      <span className="text-muted">0x{r.currentHash.slice(0, 4)}…{r.currentHash.slice(-4)}</span>
                      <span className="mt-0.5 block text-faint">{r.createdAt.replace("T", " ").slice(0, 19)}</span>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
