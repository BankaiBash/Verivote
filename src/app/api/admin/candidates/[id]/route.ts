import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-auth";
import { parseBody } from "@/lib/http";
import { candidateUpdateSchema } from "@/lib/admin-schemas";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

async function draftCandidate(id: string) {
  const c = await db.candidate.findUnique({ where: { id }, include: { election: true } });
  if (!c) return { res: NextResponse.json({ error: "Candidate not found" }, { status: 404 }) };
  if (c.election.status !== "DRAFT") {
    return { res: NextResponse.json({ error: "Candidates can only change while the election is a draft." }, { status: 409 }) };
  }
  return { c };
}

export async function PATCH(req: Request, { params }: Ctx) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const { id } = await params;
  const body = await parseBody(req, candidateUpdateSchema);
  if ("error" in body) return body.error;
  const g = await draftCandidate(id);
  if (g.res) return g.res;
  const candidate = await db.candidate.update({ where: { id }, data: body.data });
  return NextResponse.json({ candidate });
}

export async function DELETE(req: Request, { params }: Ctx) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const { id } = await params;
  const g = await draftCandidate(id);
  if (g.res) return g.res;
  await db.candidate.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
