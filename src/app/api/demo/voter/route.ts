import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { demoEnabled } from "@/lib/demo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Demo mode only: hands out an unvoted demo voter email for one-click login. */
export async function GET() {
  if (!demoEnabled()) return NextResponse.json({ error: "Demo mode is disabled." }, { status: 404 });
  const available = await db.voterRegistry.findMany({
    where: { hasVoted: false, email: { startsWith: "demo-voter-" } },
    orderBy: { email: "asc" },
    take: 5,
    select: { email: true },
  });
  if (available.length === 0) {
    return NextResponse.json(
      { error: "All demo voters have voted. Use Admin → Reset demo data." },
      { status: 409 },
    );
  }
  // Light randomisation so simultaneous visitors rarely collide.
  const pick = available[Math.floor(Math.random() * available.length)];
  return NextResponse.json({ email: pick.email });
}
