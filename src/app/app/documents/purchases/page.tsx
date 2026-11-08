import { DocumentList } from "../DocumentList";

export default function PurchasesPage({ searchParams }: PageProps<"/app/documents/purchases">) {
  return <DocumentList sectionKey="purchases" searchParams={searchParams} />;
}
