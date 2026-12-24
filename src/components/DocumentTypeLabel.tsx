import { useTranslations } from "next-intl";
import type { DocumentType } from "@/db/schema";
import { DocumentTypeIcon } from "./DocumentTypeIcon";

export function DocumentTypeLabel({ type }: { type: DocumentType }) {
  const t = useTranslations("documents.shortTypes");

  return (
    <span className="flex min-w-0 items-center gap-2">
      <DocumentTypeIcon type={type} />
      <span className="truncate">{t(type)}</span>
    </span>
  );
}
