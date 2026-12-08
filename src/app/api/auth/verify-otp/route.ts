import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { generateRawToken, hashOtp, hashToken } from "@/lib/crypto";
import { rateLimit } from "@/lib/rate-limit";
import { verifyOtpSchema } from "@/lib/schemas";

export const runtime = "nodejs";

const FAIL = { error: "Invalid or expired code." };

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = verifyOtpSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request", issues: parsed.error.issues.map((i) => i.message) },
      { status: 400 },
    );
  }
  const { email, otp } = parsed.data;

  // A 6-digit code is brute-forceable without attempt limits.
  if (!rateLimit(`otp-verify:${email}`, 5, 10 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many attempts. Request a new code." }, { status: 429 });
  }

  const election = await db.election.findFirst({
    where: { status: "ACTIVE", startsAt: { lte: new Date() }, endsAt: { gt: new Date() } },
    orderBy: { startsAt: "desc" },
  });
  if (!election) {
    return NextResponse.json({ error: "No election is currently open." }, { status: 409 });
  }

  const rawToken = generateRawToken();

  try {
    await db.$transaction(async (tx) => {
      // Atomic compare-and-set: matches only an unexpired, correct OTP for a
      // voter who has not voted. Double-submits/races update 0 rows.
      const claimed = await tx.voterRegistry.updateMany({
        where: {
          email,
          hasVoted: false,
          otpHash: hashOtp(email, otp),
          otpExpiresAt: { gt: new Date() },
        },
        data: { hasVoted: true, otpHash: null, otpExpiresAt: null },
      });
      if (claimed.count !== 1) throw new Error("CLAIM_FAILED");

      // Token carries no reference to the voter; only its hash is stored.
      await tx.blindedToken.create({
        data: { tokenHash: hashToken(rawToken), electionId: election.id },
      });
    });
  } catch (e) {
    if (e instanceof Error && e.message === "CLAIM_FAILED") {
      return NextResponse.json(FAIL, { status: 401 });
    }
    throw e;
  }

  return NextResponse.json({
    ok: true,
    token: rawToken,
    election: { id: election.id, title: election.title },
  });
}
