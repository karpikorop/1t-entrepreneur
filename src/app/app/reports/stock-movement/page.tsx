import { ReportPage } from "../ReportPage";

export default function StockMovementReportPage({ searchParams }: PageProps<"/app/reports/stock-movement">) {
  return <ReportPage reportKey="stockMovement" searchParams={searchParams} />;
}
