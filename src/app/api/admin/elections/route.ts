import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-auth";
import { parseBody } from "@/lib/http";
import { electionCreateSchema } from "@/lib/admin-schemas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const elections = await db.election.findMany({
    orderBy: { startsAt: "desc" },
    include: {
      candidates: { orderBy: { name: "asc" } },
      _count: { select: { ledger: true } },
    },
  });
  return NextResponse.json({ elections });
}

export async function POST(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const body = await parseBody(req, electionCreateSchema);
  if ("error" in body) return body.error;
  const election = await db.election.create({ data: { ...body.data, status: "DRAFT" } });
  return NextResponse.json({ election }, { status: 201 });
}
