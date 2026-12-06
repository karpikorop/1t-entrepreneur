import { ReportPage } from "../ReportPage";

export default function SalesReportPage({ searchParams }: PageProps<"/app/reports/sales">) {
  return <ReportPage reportKey="sales" searchParams={searchParams} />;
}
