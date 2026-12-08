import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-auth";
import { parseBody } from "@/lib/http";
import { statusSchema } from "@/lib/admin-schemas";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

/** Forward-only lifecycle: DRAFT → ACTIVE → CLOSED. */
export async function POST(req: Request, { params }: Ctx) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const { id } = await params;
  const body = await parseBody(req, statusSchema);
  if ("error" in body) return body.error;
  const target = body.data.status;

  const election = await db.election.findUnique({
    where: { id },
    include: { _count: { select: { candidates: true } } },
  });
  if (!election) return NextResponse.json({ error: "Election not found" }, { status: 404 });

  const allowed =
    (election.status === "DRAFT" && target === "ACTIVE") ||
    (election.status === "ACTIVE" && target === "CLOSED");
  if (!allowed) {
    return NextResponse.json(
      { error: `Cannot move from ${election.status} to ${target}.` },
      { status: 409 },
    );
  }
  if (target === "ACTIVE" && election._count.candidates < 2) {
    return NextResponse.json({ error: "Add at least 2 candidates before activating." }, { status: 409 });
  }

  // Only one election may be open at a time (voting resolves "the" active one).
  if (target === "ACTIVE") {
    const other = await db.election.findFirst({ where: { status: "ACTIVE", id: { not: id } } });
    if (other) {
      return NextResponse.json({ error: `"${other.title}" is already active. Close it first.` }, { status: 409 });
    }
  }

  const updated = await db.election.update({ where: { id }, data: { status: target } });
  return NextResponse.json({ election: updated });
}
