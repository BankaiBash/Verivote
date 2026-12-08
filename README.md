# VeriVote

**A cryptographically verifiable, tamper-evident online voting system** built with Swiss Cryptographic Minimalism.

VeriVote separates **voter identity** from **ballot content** using one-time blinded tokens, seals every cast ballot into an append-only **SHA-256 hash chain**, and lets any observer independently audit the ledger or verify their own ballot receipt in real time.

---

## Standout Engineering Features

### 1. Blinded Token Anonymity (Identity / Ballot Separation)
- `VoterRegistry` records **who** has been issued a ballot token (`hasVoted`, HMAC-hashed OTP, expiry) and has **zero foreign keys** to `BlindedToken` or `VoteLedger`.
- During OTP verification (`POST /api/auth/verify-otp`), an atomic `prisma.$transaction` marks `hasVoted = true` and issues a 256-bit random token while storing only its SHA-256 digest in `BlindedToken`.
- Once cast, the ballot is recorded in `VoteLedger` with no reference to the voter or the token.

### 2. Tamper-Evident SHA-256 Hash Chain
- `POST /api/votes/cast` validates and consumes the `BlindedToken` and appends a `VoteLedger` block inside a single `prisma.$transaction` (serialized per election with `pg_advisory_xact_lock` on PostgreSQL).
- Each block computes:
  ```text
  currentHash = SHA256(electionId + candidateId + createdAt + previousHash)
  ```
  starting from `GENESIS_BLOCK` and strictly ordered by monotonically increasing timestamps.
- Each voter receives a salted `receiptHash` to confirm ledger inclusion on `/audit` without revealing their candidate choice.
- `GET /api/audit/verify` walks every block in order, **recomputes every SHA-256 hash from scratch**, and links against the recomputed hash rather than trusting stored values.

### 3. Real-Time SSE Results Dashboard (`/results`)
- `GET /api/results/stream` streams live snapshots via **Server-Sent Events (SSE)** whenever the ledger fingerprint changes, with automatic heartbeats and client-side reconnection.
- Renders candidate standings with **Recharts**, an animated turnout progress bar, and a live anonymized block activity feed.

### 4. Interactive Tamper Simulation & Recovery (`/admin`)
- Built for live portfolio demonstrations: clicking **Simulate Tamper Attack** mutates a historical row's `candidateId` in `VoteLedger` without updating its hash.
- Visiting `/audit` and clicking **Verify Chain Integrity** animates block-by-block verification and pinpoints the exact corrupted block in red.
- **Restore Clean Chain** recovers the original `candidateId` by matching the stored `currentHash` against the election's candidates (no backup table required).

### 5. Zero-Friction Demo Mode
- Use the top-bar **Demo Role Switcher** (`Demo Voter` / `Demo Admin`) to test the entire lifecycle without creating an account:
  - **Demo Voter**: one-click login runs the real OTP + blinded-token + slide-to-confirm ballot + receipt verification flow.
  - **Demo Admin**: create/edit elections, manage candidates, toggle `DRAFT → ACTIVE → CLOSED`, run the tamper simulation, or reset all demo data.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router), React 19, TypeScript
- **Styling & Motion:** Tailwind CSS v4, Framer Motion, Lucide React
- **Data & Validation:** Prisma ORM, PostgreSQL (with SQLite support for zero-setup local dev), Zod
- **Visualization:** Recharts

---

## Local Setup

### 1. Clone & Install
```bash
git clone https://github.com/abhikhyadinda/verivote.git
cd verivote
npm install
```

### 2. Configure Environment
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

**Option A — PostgreSQL (Recommended for production/full parity)**
Set `DATABASE_URL` in `.env` to your PostgreSQL connection string, ensure `provider = "postgresql"` in `prisma/schema.prisma`, then run:
```bash
npx prisma migrate dev --name init
npm run db:seed
```

**Option B — SQLite (Zero-setup local preview)**
If you don't have PostgreSQL running locally, set `provider = "sqlite"` in `prisma/schema.prisma` and `DATABASE_URL="file:./dev.db"` in `.env`, then run:
```bash
npx prisma generate
npx prisma db push
npm run db:seed
```

The seed script populates **2 elections** (1 active, 1 closed), **6 candidates**, **48 valid hash-chained historical votes**, and **40 demo voter accounts**.

### 3. Run the App & Tests
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

To run the hash-chain verification test suite:
```bash
npm test
```

---

## Project Structure

```text
src/
├── app/
│   ├── vote/          # Step 1 OTP auth + Step 2 Slide-to-Confirm ballot booth
│   ├── audit/         # Public chain explorer + receipt verification
│   ├── results/       # Live SSE results dashboard & activity feed
│   ├── admin/         # Election management & tamper simulation
│   └── api/           # Zod-validated auth, cast, audit, SSE stream & admin routes
├── components/        # Reusable UI primitives (Card, Badge, HashDisplay, StatusPill, SlideToConfirm)
└── lib/               # Crypto helpers, hash-chain verifier, Prisma client, seed logic
prisma/
├── schema.prisma      # Election, Candidate, VoterRegistry, BlindedToken, VoteLedger
└── seed.ts            # Deterministic portfolio demo dataset
```
