import { DocumentList } from "../DocumentList";

export default function CashPage({ searchParams }: PageProps<"/app/documents/cash">) {
  return <DocumentList sectionKey="cash" searchParams={searchParams} />;
}
