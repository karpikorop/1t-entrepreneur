import { useTranslations } from "next-intl";
import type { DocumentType } from "@/db/schema";
import { DocumentTypeIcon } from "./DocumentTypeIcon";
import { TruncatedText } from "./TruncatedText";

export function DocumentTypeLabel({ type }: { type: DocumentType }) {
  const t = useTranslations("documents.shortTypes");

  return (
    <span className="flex min-w-0 items-center gap-2">
      <DocumentTypeIcon type={type} />
      <TruncatedText text={t(type)} />
    </span>
  );
}
