import { ReportPage } from "../ReportPage";

export default function StockReportPage({ searchParams }: PageProps<"/app/reports/stock">) {
  return <ReportPage reportKey="stock" searchParams={searchParams} />;
}
