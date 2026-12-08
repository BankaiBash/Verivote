import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { demoEnabled } from "./demo";

/**
 * Demo-grade admin gate: shared secret in the `x-admin-key` header.
 * ADMIN_KEY is required in production; dev falls back to "demo-admin".
 * In demo mode the Demo Admin role receives the key from /api/demo/admin-key.
 * Replace with real authentication before any real deployment.
 */
export function expectedAdminKey(): string | null {
  if (process.env.ADMIN_KEY) return process.env.ADMIN_KEY;
  return process.env.NODE_ENV === "production" ? null : "demo-admin";
}

/** Returns an error response if unauthorized, otherwise null. */
export function requireAdmin(req: Request): NextResponse | null {
  const expected = expectedAdminKey();
  const given = req.headers.get("x-admin-key") ?? "";
  if (!expected) {
    return NextResponse.json({ error: "Admin access is not configured." }, { status: 503 });
  }
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return null;
}

export function tamperDemoEnabled(): boolean {
  return demoEnabled() || process.env.ENABLE_TAMPER_DEMO === "true";
}
