import { Link } from "react-router-dom";
import { formatDate } from "@/lib/format";
import { formatRef } from "@/lib/reportHelpers";
import DataTable from "../ui/DataTable";
import StatusBadge from "../ui/StatusBadge";
import CategoryBadge from "../ui/CategoryBadge";

export default function MyReportsTable({ caption, reports }) {
  const columns = [
    { key: "ref", header: "Reference", render: (report) => <span className="table__id">{formatRef(report.ref_no)}</span> },
    { key: "title", header: "Title", render: (report) => <span className="table__title">{report.title}</span> },
    { key: "category", header: "Category", render: (report) => <CategoryBadge category={report.category} /> },
    { key: "status", header: "Status", render: (report) => <StatusBadge status={report.status} /> },
    { key: "date", header: "Reported", render: (report) => formatDate(report.created_at.slice(0, 10)) },
    {
      key: "view",
      header: "Details",
      render: (report) => (
        <Link to={`/my-reports/${report.id}`} className="link-arrow">
          View
          <span className="visually-hidden"> {report.title}</span>
        </Link>
      ),
    },
  ];
  return (
    <DataTable
      caption={caption}
      columns={columns}
      rows={reports}
      getRowKey={(report) => report.id}
      emptyMessage="No reports to show."
    />
  );
}
