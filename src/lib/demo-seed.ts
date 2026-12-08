import { randomBytes, randomUUID } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { computeBlockHash, generateReceiptHash, GENESIS } from "./ledger";
import { hashToken } from "./crypto";

const DAY = 24 * 60 * 60 * 1000;

/** Deterministic PRNG so every seed produces the same demo story. */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type CandidateSpec = { name: string; party: string; manifesto: string; weight: number };
type ElectionSpec = {
  title: string;
  description: string;
  status: "ACTIVE" | "CLOSED";
  startsAt: Date;
  endsAt: Date;
  /** Latest moment a historical ballot may carry. */
  votesUntil: Date;
  votes: number;
  candidates: CandidateSpec[];
};

export const DEMO_VOTER_COUNT = 40;
const REGULAR_VOTERS = 30;

export function demoVoterEmail(n: number) {
  return `demo-voter-${String(n).padStart(2, "0")}@verivote.demo`;
}

/**
 * Wipes all data and rebuilds the portfolio demo: 2 elections, 6 candidates,
 * 48 valid hash-chained historical ballots and a voter registry.
 * Uses the exact same hashing code as the live cast endpoint.
 */
export async function seedDemo(db: PrismaClient) {
  const now = Date.now();
  const rand = mulberry32(20260612);

  const specs: ElectionSpec[] = [
    {
      title: "Riverside City Council 2026",
      description: "Choose the next representative for Ward 4. One ballot per registered voter.",
      status: "ACTIVE",
      startsAt: new Date(now - 5 * DAY),
      endsAt: new Date(now + 9 * DAY),
      votesUntil: new Date(now - 10 * 60 * 1000),
      votes: 26,
      candidates: [
        { name: "Amara Okafor", party: "Civic Forward", manifesto: "Transparent budgets, open data and a participatory spending portal.", weight: 4 },
        { name: "Lukas Berger", party: "Common Ground", manifesto: "Fix local infrastructure first: roads, water and safe cycling routes.", weight: 3 },
        { name: "Mei Tanaka", party: "Independent", manifesto: "Digital public services that work for everyone, on any device.", weight: 3 },
      ],
    },
    {
      title: "Westbrook School Board Referendum 2025",
      description: "Select the preferred chair of the Westbrook School Board. This election is closed and final.",
      status: "CLOSED",
      startsAt: new Date(now - 75 * DAY),
      endsAt: new Date(now - 60 * DAY),
      votesUntil: new Date(now - 60 * DAY),
      votes: 22,
      candidates: [
        { name: "Daniel Reyes", party: "Parents First", manifesto: "Smaller class sizes and a guaranteed free lunch programme.", weight: 3 },
        { name: "Priya Raman", party: "Education Alliance", manifesto: "Invest in teachers, STEM labs and after-school mentoring.", weight: 5 },
        { name: "Sofia Lindqvist", party: "Independent", manifesto: "Balanced budgets and transparent procurement for every contract.", weight: 2 },
      ],
    },
  ];

  const elections: { id: string; title: string; description: string; status: "ACTIVE" | "CLOSED"; startsAt: Date; endsAt: Date }[] = [];
  const candidates: { id: string; electionId: string; name: string; party: string; manifesto: string }[] = [];
  const ledger: {
    id: string; electionId: string; candidateId: string; previousHash: string;
    currentHash: string; receiptHash: string; createdAt: Date;
  }[] = [];
  const tokens: { id: string; tokenHash: string; electionId: string; used: boolean; createdAt: Date }[] = [];

  for (const s of specs) {
    const electionId = randomUUID();
    elections.push({
      id: electionId, title: s.title, description: s.description,
      status: s.status, startsAt: s.startsAt, endsAt: s.endsAt,
    });
    const cands = s.candidates.map((c) => ({ ...c, id: randomUUID() }));
    for (const c of cands) {
      candidates.push({ id: c.id, electionId, name: c.name, party: c.party, manifesto: c.manifesto });
    }

    // Strictly increasing timestamps between start+1h and votesUntil.
    const from = s.startsAt.getTime() + 60 * 60 * 1000;
    const to = s.votesUntil.getTime();
    const times = Array.from({ length: s.votes }, () => Math.floor(from + rand() * (to - from))).sort((a, b) => a - b);
    for (let i = 1; i < times.length; i++) if (times[i] <= times[i - 1]) times[i] = times[i - 1] + 1;

    const totalWeight = cands.reduce((n, c) => n + c.weight, 0);
    let previousHash = GENESIS;
    for (const t of times) {
      let roll = rand() * totalWeight;
      const pick = cands.find((c) => (roll -= c.weight) < 0) ?? cands[0];
      const createdAt = new Date(t);
      const currentHash = computeBlockHash(electionId, pick.id, createdAt, previousHash);
      ledger.push({
        id: randomUUID(), electionId, candidateId: pick.id, previousHash,
        currentHash, receiptHash: generateReceiptHash(currentHash), createdAt,
      });
      previousHash = currentHash;

      // Spent tokens carry no link to the ballot (independent random time).
      tokens.push({
        id: randomUUID(), tokenHash: hashToken(randomBytes(32).toString("hex")), electionId, used: true,
        createdAt: new Date(from + Math.floor(rand() * (to - from))),
      });
    }
  }

  const voters = [
    ...Array.from({ length: REGULAR_VOTERS }, (_, i) => ({
      email: `voter${String(i + 1).padStart(2, "0")}@example.com`,
      // Registry only records WHO voted, never for whom.
      hasVoted: i < 26,
    })),
    ...Array.from({ length: DEMO_VOTER_COUNT }, (_, i) => ({ email: demoVoterEmail(i + 1), hasVoted: false })),
  ];

  await db.$transaction(
    [
      db.voteLedger.deleteMany(),
      db.blindedToken.deleteMany(),
      db.candidate.deleteMany(),
      db.election.deleteMany(),
      db.voterRegistry.deleteMany(),
      db.election.createMany({ data: elections }),
      db.candidate.createMany({ data: candidates }),
      db.voteLedger.createMany({ data: ledger }),
      db.blindedToken.createMany({ data: tokens }),
      db.voterRegistry.createMany({ data: voters }),
    ],
  );

  return { elections: elections.length, candidates: candidates.length, votes: ledger.length, voters: voters.length };
}
