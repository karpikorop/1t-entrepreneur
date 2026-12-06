import { ReportPage } from "../ReportPage";

export default function CounterpartyReportPage({ searchParams }: PageProps<"/app/reports/counterparty">) {
  return <ReportPage reportKey="counterparty" searchParams={searchParams} />;
}
