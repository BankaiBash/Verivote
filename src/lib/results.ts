import { db } from "@/lib/db";

export type ResultsSnapshot = {
  election: { id: string; title: string; status: string } | null;
  candidates: { id: string; name: string; party: string | null; votes: number }[];
  totalVotes: number;
  registered: number;
  turnout: number; // percentage 0-100
  recent: { index: number; currentHash: string; createdAt: string }[];
  generatedAt: string;
};

export async function resolveElection(electionId?: string) {
  if (electionId) return db.election.findUnique({ where: { id: electionId } });
  return (
    (await db.election.findFirst({ where: { status: "ACTIVE" }, orderBy: { startsAt: "desc" } })) ??
    (await db.election.findFirst({ orderBy: { startsAt: "desc" } }))
  );
}

/** Cheap change detector: ledger size + newest hash. */
export async function ledgerFingerprint(electionId: string): Promise<string> {
  const [count, last] = await Promise.all([
    db.voteLedger.count({ where: { electionId } }),
    db.voteLedger.findFirst({
      where: { electionId },
      orderBy: { createdAt: "desc" },
      select: { currentHash: true },
    }),
  ]);
  return `${count}:${last?.currentHash ?? ""}`;
}

export async function buildSnapshot(electionId?: string): Promise<ResultsSnapshot> {
  const election = await resolveElection(electionId);
  if (!election) {
    return {
      election: null, candidates: [], totalVotes: 0, registered: 0, turnout: 0,
      recent: [], generatedAt: new Date().toISOString(),
    };
  }
  const [candidates, grouped, registered, recentRows] = await Promise.all([
    db.candidate.findMany({
      where: { electionId: election.id },
      select: { id: true, name: true, party: true },
      orderBy: { name: "asc" },
    }),
    db.voteLedger.groupBy({
      by: ["candidateId"],
      where: { electionId: election.id },
      _count: { _all: true },
    }),
    db.voterRegistry.count(),
    db.voteLedger.findMany({
      where: { electionId: election.id },
      orderBy: { createdAt: "desc" },
      take: 12,
      select: { currentHash: true, createdAt: true },
    }),
  ]);
  const counts = new Map(grouped.map((g) => [g.candidateId, g._count._all]));
  const totalVotes = grouped.reduce((n, g) => n + g._count._all, 0);

  return {
    election: { id: election.id, title: election.title, status: election.status },
    candidates: candidates
      .map((c) => ({ ...c, votes: counts.get(c.id) ?? 0 }))
      .sort((a, b) => b.votes - a.votes || a.name.localeCompare(b.name)),
    totalVotes,
    registered,
    turnout: registered > 0 ? Math.min(100, (totalVotes / registered) * 100) : 0,
    // Block index = position in the chain (newest first).
    recent: recentRows.map((r, i) => ({
      index: totalVotes - 1 - i,
      currentHash: r.currentHash,
      createdAt: r.createdAt.toISOString(),
    })),
    generatedAt: new Date().toISOString(),
  };
}
