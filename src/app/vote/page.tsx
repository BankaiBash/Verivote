import { PageHeader } from "@/components/ui/page-shell";
import { VoteFlow } from "./vote-flow";

export default function VotePage() {
  return (
    <>
      <PageHeader
        eyebrow="01 / Ballot"
        title="Vote"
        description="Verify your identity with a one-time code. You will then receive an anonymous, single-use ballot token."
      />
      <VoteFlow />
    </>
  );
}
