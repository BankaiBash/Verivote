import { randomInt } from "node:crypto";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin, tamperDemoEnabled } from "@/lib/admin-auth";
import { parseBody } from "@/lib/http";
import { tamperSchema } from "@/lib/admin-schemas";
import { computeBlockHash } from "@/lib/ledger";
import { resolveElection } from "@/lib/results";

export const runtime = "nodejs";

/**
 * PORTFOLIO DEMO ONLY. Rewrites one historical row's candidateId WITHOUT
 * touching its hashes, so /api/audit/verify flags the exact block.
 */
export async function POST(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  if (!tamperDemoEnabled()) {
    return NextResponse.json({ error: "Tamper demo is disabled." }, { status: 403 });
  }
  const body = await parseBody(req, tamperSchema);
  if ("error" in body) return body.error;

  const election = await resolveElection(body.data.electionId);
  if (!election) return NextResponse.json({ error: "No election found." }, { status: 404 });

  const result = await db.$transaction(async (tx) => {
    if (!process.env.DATABASE_URL?.startsWith("file:")) {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${election.id}))`;
    }
    const rows = await tx.voteLedger.findMany({
      where: { electionId: election.id },
      orderBy: { createdAt: "asc" },
    });
    if (rows.length === 0) return { error: "Ledger is empty. Cast a vote first.", status: 409 };

    const alreadyBroken = rows.some(
      (r) => computeBlockHash(r.electionId, r.candidateId, r.createdAt, r.previousHash) !== r.currentHash,
    );
    if (alreadyBroken) return { error: "Chain is already tampered. Restore it first.", status: 409 };

    const candidates = await tx.candidate.findMany({ where: { electionId: election.id } });
    if (candidates.length < 2) return { error: "Need at least 2 candidates.", status: 409 };

    // A historical row: never the newest one when older rows exist.
    const index = rows.length > 1 ? randomInt(0, rows.length - 1) : 0;
    const target = rows[index];
    const others = candidates.filter((c) => c.id !== target.candidateId);
    const swapTo = others[randomInt(0, others.length)];

    await tx.voteLedger.update({ where: { id: target.id }, data: { candidateId: swapTo.id } });
    return { index };
  });

  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true, tamperedBlock: result.index, electionId: election.id });
}
