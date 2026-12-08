import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin, tamperDemoEnabled } from "@/lib/admin-auth";
import { parseBody } from "@/lib/http";
import { tamperSchema } from "@/lib/admin-schemas";
import { computeBlockHash } from "@/lib/ledger";
import { resolveElection } from "@/lib/results";

export const runtime = "nodejs";

/**
 * Restores rows whose candidateId was altered. The hash commits to the original
 * candidate, so the original is the (few) candidate(s) of that election whose
 * recomputed hash matches the stored one: no backup table needed.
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
    const [rows, candidates] = await Promise.all([
      tx.voteLedger.findMany({ where: { electionId: election.id }, orderBy: { createdAt: "asc" } }),
      tx.candidate.findMany({ where: { electionId: election.id }, select: { id: true } }),
    ]);
    let restored = 0;
    let unrecoverable = 0;
    for (const r of rows) {
      if (computeBlockHash(r.electionId, r.candidateId, r.createdAt, r.previousHash) === r.currentHash) continue;
      const original = candidates.find(
        (c) => computeBlockHash(r.electionId, c.id, r.createdAt, r.previousHash) === r.currentHash,
      );
      if (original) {
        await tx.voteLedger.update({ where: { id: r.id }, data: { candidateId: original.id } });
        restored++;
      } else {
        unrecoverable++;
      }
    }
    return { restored, unrecoverable };
  });

  return NextResponse.json({ ok: result.unrecoverable === 0, ...result });
}
