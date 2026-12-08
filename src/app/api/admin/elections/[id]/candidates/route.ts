import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-auth";
import { parseBody } from "@/lib/http";
import { candidateCreateSchema } from "@/lib/admin-schemas";

export const runtime = "nodejs";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const { id } = await params;
  const body = await parseBody(req, candidateCreateSchema);
  if ("error" in body) return body.error;

  const election = await db.election.findUnique({ where: { id } });
  if (!election) return NextResponse.json({ error: "Election not found" }, { status: 404 });
  if (election.status !== "DRAFT") {
    return NextResponse.json({ error: "Candidates can only change while the election is a draft." }, { status: 409 });
  }
  const candidate = await db.candidate.create({ data: { ...body.data, electionId: id } });
  return NextResponse.json({ candidate }, { status: 201 });
}
