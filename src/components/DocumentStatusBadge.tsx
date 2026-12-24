import { useTranslations } from "next-intl";
import { Badge, type Tone } from "@/components/ui/badge";
import type { DocumentStatus, DocumentType } from "@/db/schema";

const statusTone: Record<DocumentStatus, Tone> = { draft: "amber", posted: "green", deleted: "red" };

/** A draft sale is shown as a reserve, because it holds goods for the customer. */
export function DocumentStatusBadge({ type, status }: { type: DocumentType; status: DocumentStatus }) {
  const t = useTranslations("documents.status");
  const label = status === "draft" && type === "sale" ? "reserve" : status;

  return (
    <Badge tone={statusTone[status]} dot>
      {t(label)}
    </Badge>
  );
}
