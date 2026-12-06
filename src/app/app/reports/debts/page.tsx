import { ReportPage } from "../ReportPage";

export default function DebtsReportPage({ searchParams }: PageProps<"/app/reports/debts">) {
  return <ReportPage reportKey="debts" searchParams={searchParams} />;
}
