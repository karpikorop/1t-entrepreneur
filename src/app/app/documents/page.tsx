import { DocumentList } from "./DocumentList";

export default function AllDocumentsPage({ searchParams }: PageProps<"/app/documents">) {
  return <DocumentList sectionKey="all" searchParams={searchParams} />;
}
