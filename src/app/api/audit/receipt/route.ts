import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { HEX64 } from "@/lib/ledger";
import type { ReceiptResponse } from "@/lib/audit-types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const querySchema = z.object({ hash: z.string().trim().toLowerCase().regex(HEX64, "Receipt must be 64 hex characters") });

/** Confirms a receipt exists. Never reveals the candidate. */
export async function GET(req: Request) {
  const parsed = querySchema.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }
  const row = await db.voteLedger.findUnique({
    where: { receiptHash: parsed.data.hash },
    select: { electionId: true, currentHash: true, createdAt: true, election: { select: { title: true } } },
  });
  if (!row) return NextResponse.json({ found: false } satisfies ReceiptResponse);

  const index = await db.voteLedger.count({
    where: { electionId: row.electionId, createdAt: { lt: row.createdAt } },
  });
  return NextResponse.json({
    found: true,
    index,
    currentHash: row.currentHash,
    createdAt: row.createdAt.toISOString(),
    election: row.election.title,
  } satisfies ReceiptResponse);
}
