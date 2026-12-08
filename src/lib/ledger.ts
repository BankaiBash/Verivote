import { createHash, randomBytes } from "node:crypto";

export const GENESIS = "GENESIS_BLOCK";

/** currentHash = SHA256(electionId + candidateId + timestamp + previousHash) */
export function computeBlockHash(
  electionId: string,
  candidateId: string,
  timestamp: Date,
  previousHash: string,
): string {
  return createHash("sha256")
    .update(`${electionId}${candidateId}${timestamp.toISOString()}${previousHash}`)
    .digest("hex");
}

/**
 * Per-ballot receipt: bound to the block but salted with a random nonce that is
 * never stored, so it cannot be linked back to the token or the voter.
 */
export function generateReceiptHash(currentHash: string): string {
  return createHash("sha256")
    .update(currentHash)
    .update(randomBytes(32))
    .digest("hex");
}

export const HEX64 = /^[0-9a-f]{64}$/;

export type ChainRow = {
  electionId: string;
  candidateId: string;
  previousHash: string;
  currentHash: string;
  createdAt: Date;
};

/**
 * Walks rows in chain order and recomputes every SHA-256 from the row's own
 * fields. Stored hashes are only ever compared against the recomputation,
 * never trusted. Returns the first corrupted index, if any.
 */
export function verifyChain(rows: ChainRow[]): { brokenAt: number | null; reason: string | null } {
  let expectedPrev = GENESIS;
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (row.previousHash !== expectedPrev) {
      return {
        brokenAt: i,
        reason:
          i === 0
            ? "First block does not reference the genesis block."
            : "previousHash does not match the preceding block's recomputed hash.",
      };
    }
    const recomputed = computeBlockHash(row.electionId, row.candidateId, row.createdAt, row.previousHash);
    if (recomputed !== row.currentHash) {
      return { brokenAt: i, reason: "Stored hash does not match the recomputed SHA-256 of the block contents." };
    }
    // Link against the RECOMPUTED hash, not the stored one.
    expectedPrev = recomputed;
  }
  return { brokenAt: null, reason: null };
}

