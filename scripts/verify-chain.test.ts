import assert from "node:assert/strict";
import { computeBlockHash, GENESIS, verifyChain, type ChainRow } from "../src/lib/ledger";

function build(n: number): ChainRow[] {
  const rows: ChainRow[] = [];
  let prev = GENESIS;
  for (let i = 0; i < n; i++) {
    const createdAt = new Date(1_700_000_000_000 + i * 1000);
    const candidateId = `cand-${i % 3}`;
    const currentHash = computeBlockHash("el-1", candidateId, createdAt, prev);
    rows.push({ electionId: "el-1", candidateId, previousHash: prev, currentHash, createdAt });
    prev = currentHash;
  }
  return rows;
}
const clone = (rows: ChainRow[]) => rows.map((r) => ({ ...r }));
let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`  ok  ${name}`);
}

test("intact chain verifies", () => assert.equal(verifyChain(build(50)).brokenAt, null));
test("empty ledger is valid", () => assert.equal(verifyChain([]).brokenAt, null));

test("candidateId tamper (hash untouched) is caught at the exact block", () => {
  const rows = clone(build(50));
  rows[17].candidateId = "cand-other";
  assert.equal(verifyChain(rows).brokenAt, 17);
});

test("timestamp tamper is caught", () => {
  const rows = clone(build(20));
  rows[5].createdAt = new Date(rows[5].createdAt.getTime() + 1);
  assert.equal(verifyChain(rows).brokenAt, 5);
});

test("stored-hash forgery is caught (stored values are not trusted)", () => {
  const rows = clone(build(20));
  rows[9].currentHash = "0".repeat(64);
  assert.equal(verifyChain(rows).brokenAt, 9);
});

test("tamper + consistently rewritten hash is caught at the NEXT link", () => {
  const rows = clone(build(20));
  rows[4].candidateId = "cand-other";
  rows[4].currentHash = computeBlockHash("el-1", "cand-other", rows[4].createdAt, rows[4].previousHash);
  assert.equal(verifyChain(rows).brokenAt, 5);
});

test("deleting a middle block is caught", () => {
  const rows = clone(build(20));
  rows.splice(8, 1);
  assert.equal(verifyChain(rows).brokenAt, 8);
});

test("first block must reference genesis", () => {
  const rows = clone(build(5)).slice(1);
  assert.equal(verifyChain(rows).brokenAt, 0);
});

console.log(`${passed} tests passed`);
