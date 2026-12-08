import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Public: the open election and its candidates. */
export async function GET() {
  const now = new Date();
  const election = await db.election.findFirst({
    where: { status: "ACTIVE", startsAt: { lte: now }, endsAt: { gt: now } },
    orderBy: { startsAt: "desc" },
    select: {
      id: true,
      title: true,
      description: true,
      endsAt: true,
      candidates: {
        select: { id: true, name: true, party: true, manifesto: true, avatarUrl: true },
        orderBy: { name: "asc" },
      },
    },
  });
  if (!election) return NextResponse.json({ error: "No election is currently open." }, { status: 404 });
  return NextResponse.json({ election });
}
