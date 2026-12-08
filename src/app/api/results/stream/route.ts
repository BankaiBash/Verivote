import { buildSnapshot, ledgerFingerprint, resolveElection } from "@/lib/results";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const POLL_MS = 1000;
const HEARTBEAT_MS = 15000;

/**
 * SSE stream of tallies + turnout. The server watches the ledger fingerprint
 * (works across server processes) and pushes a fresh snapshot whenever a block
 * is appended or changed.
 */
export async function GET(req: Request) {
  const electionId = new URL(req.url).searchParams.get("electionId") ?? undefined;
  const enc = new TextEncoder();
  let timer: ReturnType<typeof setInterval> | undefined;

  const stream = new ReadableStream({
    async start(controller) {
      let closed = false;
      let lastFp = "";
      let lastBeat = Date.now();
      let busy = false;

      const send = (event: string, data: unknown) =>
        controller.enqueue(enc.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));

      const close = () => {
        if (closed) return;
        closed = true;
        clearInterval(timer);
        try { controller.close(); } catch { /* already closed */ }
      };
      req.signal.addEventListener("abort", close);

      const tick = async (force = false) => {
        if (closed || busy) return;
        busy = true;
        try {
          const election = await resolveElection(electionId);
          const fp = election ? await ledgerFingerprint(election.id) : "none";
          if (force || fp !== lastFp) {
            lastFp = fp;
            send("snapshot", await buildSnapshot(election?.id));
            lastBeat = Date.now();
          } else if (Date.now() - lastBeat > HEARTBEAT_MS) {
            controller.enqueue(enc.encode(`: ping\n\n`));
            lastBeat = Date.now();
          }
        } catch {
          if (!closed) send("error", { message: "Temporary data error" });
        } finally {
          busy = false;
        }
      };

      controller.enqueue(enc.encode(`retry: 3000\n\n`));
      await tick(true);
      timer = setInterval(() => void tick(), POLL_MS);
    },
    cancel() {
      clearInterval(timer);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
