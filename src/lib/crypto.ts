import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

const SECRET = process.env.OTP_SECRET ?? "dev-only-insecure-secret";

export const OTP_TTL_MS = 5 * 60 * 1000;

export function generateOtp(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

/** HMAC bound to the email so identical OTPs never share a hash. */
export function hashOtp(email: string, otp: string): string {
  return createHmac("sha256", SECRET).update(`${email}:${otp}`).digest("hex");
}

export function safeEqualHex(a: string, b: string): boolean {
  const x = Buffer.from(a, "hex");
  const y = Buffer.from(b, "hex");
  return x.length === y.length && timingSafeEqual(x, y);
}

/** 256-bit raw ballot token (returned to the client once, never stored). */
export function generateRawToken(): string {
  return randomBytes(32).toString("hex");
}

export function hashToken(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}
