"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { LockOpen, Mail, KeyRound, Loader2, Sparkles } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { HashDisplay } from "@/components/ui/hash-display";
import { StatusPill } from "@/components/ui/status-pill";
import { useToast } from "@/components/ui/toast";
import { useRole } from "@/components/role-context";
import { cn } from "@/lib/cn";
import { BallotBooth } from "./ballot-booth";

type Step = "email" | "otp" | "unlocked";

const slide = {
  initial: { opacity: 0, x: 24 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -24 },
  transition: { duration: 0.25, ease: "easeOut" as const },
};

async function call<T>(url: string, body?: unknown): Promise<{ ok: boolean; data: T & { error?: string } }> {
  try {
    const res = await fetch(url, {
      method: body === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({ error: "Unexpected server response." }));
    return { ok: res.ok, data };
  } catch {
    return { ok: false, data: { error: "Network error. Check your connection." } as T & { error?: string } };
  }
}

const inputCls =
  "w-full rounded border border-line bg-obsidian px-3 py-2.5 text-sm text-ink placeholder:text-faint focus:border-faint focus:outline-none";
const btnCls =
  "inline-flex w-full items-center justify-center gap-2 rounded bg-ink px-4 py-2.5 text-sm font-medium text-obsidian transition-opacity hover:opacity-90 disabled:opacity-50";

export function VoteFlow() {
  const { role, setRole, hydrated } = useRole();
  const { toast } = useToast();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [electionTitle, setElectionTitle] = useState("");
  const [spent, setSpent] = useState(false);
  const otpRef = useRef<HTMLInputElement>(null);

  function fail(message: string) {
    setError(message);
    toast(message, "error");
  }

  async function requestOtp(address: string) {
    setLoading(true);
    setError(null);
    const { ok, data } = await call<{ devOtp?: string }>("/api/auth/request-otp", { email: address });
    setLoading(false);
    if (!ok) {
      fail(data.error ?? "Could not request a code.");
      return { ok: false as const, devOtp: null };
    }
    return { ok: true as const, devOtp: data.devOtp ?? null };
  }

  async function verify(address: string, code: string) {
    setLoading(true);
    setError(null);
    const { ok, data } = await call<{ token?: string; election?: { title: string } }>("/api/auth/verify-otp", {
      email: address,
      otp: code,
    });
    setLoading(false);
    if (!ok || !data.token) {
      fail(data.error ?? "Verification failed.");
      return false;
    }
    setToken(data.token);
    setElectionTitle(data.election?.title ?? "");
    setDevOtp(null);
    setOtp("");
    setStep("unlocked");
    return true;
  }

  async function onEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await requestOtp(email);
    if (res.ok) {
      setDevOtp(res.devOtp);
      setStep("otp");
    }
  }

  /** One-click demo: runs the real OTP flow end to end with a seeded demo voter. */
  async function demoLogin() {
    setLoading(true);
    setError(null);
    const pick = await call<{ email?: string }>("/api/demo/voter");
    if (!pick.ok || !pick.data.email) {
      setLoading(false);
      return fail(pick.data.error ?? "Demo voters are unavailable.");
    }
    const address = pick.data.email;
    setEmail(address);
    const res = await requestOtp(address);
    if (!res.ok) {
      setLoading(false);
      return;
    }
    if (!res.devOtp) {
      setLoading(false);
      return fail("Demo OTP was not provided by the server.");
    }
    await verify(address, res.devOtp);
  }

  const stepIndex = step === "email" ? 1 : step === "otp" ? 2 : 3;

  if (hydrated && role === "admin") {
    return (
      <Card className="mx-auto max-w-lg border-dashed">
        <CardBody className="py-14 text-center">
          <h2 className="font-medium">You are viewing as Demo Admin</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-muted">
            Admins manage elections and cannot cast ballots. Switch to Demo Voter to try the voting flow.
          </p>
          <button onClick={() => setRole("voter")} className={cn(btnCls, "mx-auto mt-6 max-w-[200px]")}>
            Switch to Demo Voter
          </button>
        </CardBody>
      </Card>
    );
  }

  return (
    <div className="mx-auto max-w-lg">
      <div className="mb-6 flex items-center gap-2" role="img" aria-label={`Step ${stepIndex} of 3`}>
        {[1, 2, 3].map((n) => (
          <span
            key={n}
            className={cn(
              "h-px flex-1 transition-colors duration-300",
              n <= stepIndex ? (step === "unlocked" ? "bg-verified" : "bg-ink") : "bg-line",
            )}
          />
        ))}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {step === "email" && (
          <motion.div key="email" {...slide}>
            <Card>
              <CardHeader
                title="Step 1 · Verify your identity"
                description="Enter your registered email to receive a one-time code."
              />
              <CardBody>
                <form onSubmit={onEmailSubmit} className="space-y-4">
                  <label className="block">
                    <span className="mb-1.5 flex items-center gap-2 text-xs text-muted">
                      <Mail size={13} /> Email
                    </span>
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="demo-voter-01@verivote.demo"
                      className={inputCls}
                    />
                  </label>
                  {error && <p role="alert" className="text-sm text-danger">{error}</p>}
                  <button type="submit" disabled={loading || !email} className={btnCls}>
                    {loading && <Loader2 size={14} className="animate-spin" />}
                    Send code
                  </button>
                </form>
                <div className="my-5 flex items-center gap-3 text-xs text-faint" aria-hidden>
                  <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
                </div>
                <button
                  type="button"
                  onClick={demoLogin}
                  disabled={loading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded border border-line px-4 py-2.5 text-sm transition-colors hover:border-faint disabled:opacity-50"
                >
                  <Sparkles size={14} /> Continue as Demo Voter
                </button>
                <p className="mt-2 text-center text-xs text-faint">
                  Runs the real OTP flow with a seeded demo voter. No account needed.
                </p>
              </CardBody>
            </Card>
          </motion.div>
        )}

        {step === "otp" && (
          <motion.div key="otp" {...slide}>
            <Card>
              <CardHeader
                title="Step 1 · Enter one-time code"
                description={`If ${email} is registered, a 6-digit code was sent.`}
              />
              <CardBody>
                {devOtp && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mb-4 flex items-center justify-between rounded border border-line bg-obsidian px-3 py-2"
                  >
                    <span className="font-mono text-[10px] uppercase tracking-widest text-faint">Dev OTP</span>
                    <button
                      type="button"
                      onClick={() => {
                        setOtp(devOtp);
                        otpRef.current?.focus();
                      }}
                      className="font-mono text-sm tracking-[0.3em] text-ink hover:underline"
                      title="Click to autofill"
                    >
                      {devOtp}
                    </button>
                  </motion.div>
                )}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void verify(email, otp);
                  }}
                  className="space-y-4"
                >
                  <label className="block">
                    <span className="mb-1.5 flex items-center gap-2 text-xs text-muted">
                      <KeyRound size={13} /> 6-digit code
                    </span>
                    <input
                      ref={otpRef}
                      required
                      autoFocus
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      pattern="\d{6}"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                      placeholder="000000"
                      className={cn(inputCls, "text-center font-mono text-lg tracking-[0.5em]")}
                    />
                  </label>
                  {error && <p role="alert" className="text-sm text-danger">{error}</p>}
                  <button type="submit" disabled={loading || otp.length !== 6} className={btnCls}>
                    {loading && <Loader2 size={14} className="animate-spin" />}
                    Verify &amp; unlock ballot
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStep("email");
                      setError(null);
                      setOtp("");
                    }}
                    className="w-full py-1 text-center text-xs text-muted hover:text-ink"
                  >
                    Use a different email
                  </button>
                </form>
              </CardBody>
            </Card>
          </motion.div>
        )}

        {step === "unlocked" && token && (
          <motion.div key="unlocked" {...slide}>
            <Card className="border-verified/30">
              <CardHeader
                title="Ballot unlocked"
                description={electionTitle}
                action={<StatusPill status="verified" label="Identity verified" />}
              />
              <CardBody className="space-y-5">
                <div className="flex items-start gap-3 text-sm text-muted">
                  <LockOpen size={16} className="mt-0.5 shrink-0 text-verified" />
                  <p>
                    A one-time ballot token was issued. It is not linked to your identity. Keep this page
                    open; it will not be shown again.
                  </p>
                </div>
                {!spent && <HashDisplay label="One-time ballot token" value={token} truncateTo={12} />}
                <BallotBooth token={token} onSpent={() => setSpent(true)} />
              </CardBody>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
