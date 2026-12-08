export type AuditBlock = {
  index: number;
  previousHash: string;
  currentHash: string;
  createdAt: string;
};

export type VerifyResponse = {
  election: { id: string; title: string } | null;
  total: number;
  valid: boolean;
  /** Index of the first corrupted block, or null if the chain is intact. */
  brokenAt: number | null;
  reason: string | null;
  blocks: AuditBlock[];
};

export type ReceiptResponse =
  | { found: false }
  | { found: true; index: number; currentHash: string; createdAt: string; election: string };
