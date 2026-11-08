import { DocumentList } from "../DocumentList";

export default function StockPage({ searchParams }: PageProps<"/app/documents/stock">) {
  return <DocumentList sectionKey="stock" searchParams={searchParams} />;
}
