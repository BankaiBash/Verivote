import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { computeBlockHash, generateReceiptHash, GENESIS, HEX64 } from "@/lib/ledger";
import { hashToken } from "@/lib/crypto";

export const runtime = "nodejs";

const castSchema = z.strictObject({
  token: z.string().regex(HEX64, "Invalid token"),
  candidateId: z.string().min(1).max(64),
});

class CastError extends Error {
  constructor(
    public code: string,
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function POST(req: Request) {
  const parsed = castSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request", issues: parsed.error.issues.map((i) => i.message) },
      { status: 400 },
    );
  }
  const { token, candidateId } = parsed.data;
  const tokenHash = hashToken(token);

  try {
    const block = await db.$transaction(
      async (tx) => {
        const tok = await tx.blindedToken.findUnique({ where: { tokenHash } });
        if (!tok || tok.used) {
          throw new CastError("INVALID_TOKEN", 401, "Ballot token is invalid or already used.");
        }
        const electionId = tok.electionId;

        // Serialize ballot casting per election so the hash chain cannot fork.
        if (!process.env.DATABASE_URL?.startsWith("file:")) {
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${electionId}))`;
        }

        // Single-use: atomic claim. Rolled back with everything else on failure.
        const claimed = await tx.blindedToken.updateMany({
          where: { id: tok.id, used: false },
          data: { used: true },
        });
        if (claimed.count !== 1) {
          throw new CastError("INVALID_TOKEN", 401, "Ballot token is invalid or already used.");
        }

        const now = new Date();
        const election = await tx.election.findUnique({ where: { id: electionId } });
        if (!election || election.status !== "ACTIVE" || election.startsAt > now || election.endsAt <= now) {
          throw new CastError("CLOSED", 409, "This election is not open for voting.");
        }
        const candidate = await tx.candidate.findFirst({ where: { id: candidateId, electionId } });
        if (!candidate) {
          throw new CastError("BAD_CANDIDATE", 400, "Candidate is not part of this election.");
        }

        const last = await tx.voteLedger.findFirst({
          where: { electionId },
          orderBy: { createdAt: "desc" },
          select: { currentHash: true, createdAt: true },
        });
        const previousHash = last?.currentHash ?? GENESIS;

        // Strictly increasing timestamps keep chain order unambiguous.
        const createdAt =
          last && now.getTime() <= last.createdAt.getTime()
            ? new Date(last.createdAt.getTime() + 1)
            : now;

        const currentHash = computeBlockHash(electionId, candidateId, createdAt, previousHash);
        const receiptHash = generateReceiptHash(currentHash);

        await tx.voteLedger.create({
          data: { electionId, candidateId, previousHash, currentHash, receiptHash, createdAt },
        });
        return { receiptHash, currentHash, createdAt };
      },
      { maxWait: 5000, timeout: 10000 },
    );

    return NextResponse.json({
      ok: true,
      receiptHash: block.receiptHash,
      currentHash: block.currentHash,
      timestamp: block.createdAt.toISOString(),
    });
  } catch (e) {
    if (e instanceof CastError) {
      return NextResponse.json({ error: e.message, code: e.code }, { status: e.status });
    }
    console.error("cast failed", e);
    return NextResponse.json({ error: "Could not cast ballot." }, { status: 500 });
  }
}
