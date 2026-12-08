import { Suspense } from "react";
import { PageHeader } from "@/components/ui/page-shell";
import { AuditExplorer } from "./audit-explorer";

export default function AuditPage() {
  return (
    <>
      <PageHeader
        eyebrow="02 / Ledger"
        title="Audit Explorer"
        description="Independently verify the append-only ledger. Every block is hash-chained; anyone can recompute and check it."
      />
      <Suspense>
        <AuditExplorer />
      </Suspense>
    </>
  );
}
