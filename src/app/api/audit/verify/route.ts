import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { verifyChain } from "@/lib/ledger";
import type { VerifyResponse } from "@/lib/audit-types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const querySchema = z.object({ electionId: z.string().min(1).max(64).optional() });

export async function GET(req: Request) {
  const parsed = querySchema.safeParse(
    Object.fromEntries(new URL(req.url).searchParams),
  );
  if (!parsed.success) return NextResponse.json({ error: "Invalid query" }, { status: 400 });

  // Default: the active election, otherwise the most recent one.
  const election = parsed.data.electionId
    ? await db.election.findUnique({ where: { id: parsed.data.electionId } })
    : ((await db.election.findFirst({ where: { status: "ACTIVE" }, orderBy: { startsAt: "desc" } })) ??
      (await db.election.findFirst({ orderBy: { startsAt: "desc" } })));

  if (!election) {
    const empty: VerifyResponse = {
      election: null, total: 0, valid: true, brokenAt: null, reason: null, blocks: [],
    };
    return NextResponse.json(empty);
  }

  const rows = await db.voteLedger.findMany({
    where: { electionId: election.id },
    orderBy: { createdAt: "asc" },
    select: {
      electionId: true, candidateId: true, previousHash: true,
      currentHash: true, createdAt: true,
    },
  });

  const { brokenAt, reason } = verifyChain(rows);

  // Public view deliberately omits candidateId and receiptHash.
  const body: VerifyResponse = {
    election: { id: election.id, title: election.title },
    total: rows.length,
    valid: brokenAt === null,
    brokenAt,
    reason,
    blocks: rows.map((r, i) => ({
      index: i,
      previousHash: r.previousHash,
      currentHash: r.currentHash,
      createdAt: r.createdAt.toISOString(),
    })),
  };
  return NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
}
