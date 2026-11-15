import { Badge } from "@mantine/core";
import { useTranslations } from "next-intl";
import type { DocumentType } from "@/db/schema";
import { groupColor, typeGroup } from "@/lib/document-sections";

export function DocumentTypeBadge({ type }: { type: DocumentType }) {
  const t = useTranslations("documents.shortTypes");
  return (
    <Badge variant="light" color={groupColor[typeGroup[type]]}>
      {t(type)}
    </Badge>
  );
}
