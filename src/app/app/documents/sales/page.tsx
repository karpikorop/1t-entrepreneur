import { DocumentList } from "../DocumentList";

export default function SalesPage({ searchParams }: PageProps<"/app/documents/sales">) {
  return <DocumentList sectionKey="sales" searchParams={searchParams} />;
}
