import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin, tamperDemoEnabled } from "@/lib/admin-auth";
import { seedDemo } from "@/lib/demo-seed";

export const runtime = "nodejs";
export const maxDuration = 30;

/** Demo only: rebuilds the full portfolio dataset (wipes everything first). */
export async function POST(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  if (!tamperDemoEnabled()) {
    return NextResponse.json({ error: "Demo reset is disabled." }, { status: 403 });
  }
  const summary = await seedDemo(db);
  return NextResponse.json({ ok: true, ...summary });
}
