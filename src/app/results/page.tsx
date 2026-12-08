import { PageHeader } from "@/components/ui/page-shell";
import { ResultsDashboard } from "./results-dashboard";

export default function ResultsPage() {
  return (
    <>
      <PageHeader
        eyebrow="03 / Tally"
        title="Live Results"
        description="Tallies and turnout stream in as ballots are appended to the ledger."
      />
      <ResultsDashboard />
    </>
  );
}
