import { ReportPage } from "../ReportPage";

export default function CashReportPage({ searchParams }: PageProps<"/app/reports/cash">) {
  return <ReportPage reportKey="cash" searchParams={searchParams} />;
}
