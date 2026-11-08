import { Badge } from "@mantine/core";
import { useTranslations } from "next-intl";
import type { DocumentStatus, DocumentType } from "@/db/schema";

const statusColor: Record<DocumentStatus, string> = { draft: "yellow", posted: "green", deleted: "red" };

/** A draft sale is shown as a reserve, because it holds goods for the customer. */
export function DocumentStatusBadge({ type, status }: { type: DocumentType; status: DocumentStatus }) {
  const t = useTranslations("documents.status");
  const label = status === "draft" && type === "sale" ? "reserve" : status;

  return (
    <Badge variant="light" color={statusColor[status]}>
      {t(label)}
    </Badge>
  );
}
