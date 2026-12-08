/**
 * Demo mode lets a visitor try every feature without an account.
 * Always on outside production; in production only when DEMO_MODE=true.
 */
export function demoEnabled(): boolean {
  return process.env.NODE_ENV !== "production" || process.env.DEMO_MODE === "true";
}
