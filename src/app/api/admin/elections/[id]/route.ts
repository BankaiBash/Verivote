import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-auth";
import { parseBody } from "@/lib/http";
import { electionUpdateSchema } from "@/lib/admin-schemas";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const { id } = await params;
  const body = await parseBody(req, electionUpdateSchema);
  if ("error" in body) return body.error;

  const existing = await db.election.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Election not found" }, { status: 404 });

  // Once an election is open, only its description and end time may change.
  const d = body.data;
  if (existing.status === "CLOSED") {
    return NextResponse.json({ error: "Closed elections are immutable." }, { status: 409 });
  }
  if (existing.status === "ACTIVE" && (d.title !== undefined || d.startsAt !== undefined)) {
    return NextResponse.json({ error: "Title and start time are locked once active." }, { status: 409 });
  }
  const startsAt = d.startsAt ?? existing.startsAt;
  const endsAt = d.endsAt ?? existing.endsAt;
  if (endsAt <= startsAt) {
    return NextResponse.json({ error: "End must be after start" }, { status: 400 });
  }
  const election = await db.election.update({ where: { id }, data: d });
  return NextResponse.json({ election });
}
