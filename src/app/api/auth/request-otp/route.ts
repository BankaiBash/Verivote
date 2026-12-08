import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { demoEnabled } from "@/lib/demo";
import { generateOtp, hashOtp, OTP_TTL_MS } from "@/lib/crypto";
import { rateLimit } from "@/lib/rate-limit";
import { requestOtpSchema } from "@/lib/schemas";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = requestOtpSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request", issues: parsed.error.issues.map((i) => i.message) },
      { status: 400 },
    );
  }
  const { email } = parsed.data;

  if (!rateLimit(`otp-req:${email}`, 5, 10 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests. Try again later." }, { status: 429 });
  }

  const voter = await db.voterRegistry.findUnique({ where: { email } });
  const generic = { ok: true, message: "If this email is registered, a code has been sent." };

  // Do not reveal registration status; do not re-issue to voters who already voted.
  if (!voter || voter.hasVoted) return NextResponse.json(generic);

  const otp = generateOtp();
  await db.voterRegistry.update({
    where: { id: voter.id },
    data: { otpHash: hashOtp(email, otp), otpExpiresAt: new Date(Date.now() + OTP_TTL_MS) },
  });

  // Simulated delivery: expose the OTP only outside production so it is testable.
  if (demoEnabled()) {
    return NextResponse.json({ ...generic, devOtp: otp });
  }
  return NextResponse.json(generic);
}
