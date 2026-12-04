import { useSearchParams } from "react-router-dom";
import PageHeader from "@/components/ui/PageHeader";
import IssuesExplorer from "@/components/issues/IssuesExplorer";
import usePageTitle from "@/hooks/usePageTitle";

export default function IssuesPage() {
  usePageTitle("Explore issues");
  const [searchParams] = useSearchParams();
  return (
    <>
      <PageHeader
        eyebrow="Issue directory"
        title="Explore community reports"
        description="Search by place or keyword, then filter by category and status to find the problems that matter to you."
      />
      <IssuesExplorer key={searchParams.toString()} />
    </>
  );
}
