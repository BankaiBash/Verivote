import { NextResponse } from "next/server";
import { demoEnabled } from "@/lib/demo";
import { expectedAdminKey } from "@/lib/admin-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Demo mode only: lets the "Demo Admin" role unlock the admin API with one click. */
export async function GET() {
  const key = expectedAdminKey();
  if (!demoEnabled() || !key) {
    return NextResponse.json({ error: "Demo mode is disabled." }, { status: 404 });
  }
  return NextResponse.json({ key }, { headers: { "Cache-Control": "no-store" } });
}
