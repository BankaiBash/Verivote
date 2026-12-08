import { PageHeader } from "@/components/ui/page-shell";
import { Badge } from "@/components/ui/badge";
import { AdminPanel } from "./admin-panel";

export default function AdminPage() {
  return (
    <>
      <PageHeader
        eyebrow="04 / Control"
        title="Admin Command Center"
        description="Create elections, manage candidates and move elections through Draft → Active → Closed."
        badge={<Badge mono>Demo</Badge>}
      />
      <AdminPanel />
    </>
  );
}
