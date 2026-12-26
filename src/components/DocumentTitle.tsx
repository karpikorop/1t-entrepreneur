"use client";

import { CircleHelp } from "lucide-react";
import { useTranslations } from "next-intl";
import { DocumentStatusBadge } from "@/components/DocumentStatusBadge";
import { DocumentTypeIcon } from "@/components/DocumentTypeIcon";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { DocumentStatus, DocumentType } from "@/db/schema";

interface DocumentTitleProps {
  type: DocumentType;
  /** `null` for a document that is not saved yet. */
  saved: { number: string; status: DocumentStatus } | null;
  /** Adds a button that explains the document type. */
  hasHelp?: boolean;
}

/** The heading of the page of one document. */
export function DocumentTitle({ type, saved, hasHelp = false }: DocumentTitleProps) {
  const t = useTranslations("documents");
  const td = useTranslations("document");
  const tf = useTranslations("documentForm");
  const name = t(`types.${type}`);

  return (
    <div className="flex items-start gap-3">
      <DocumentTypeIcon type={type} size="lg" />
      <h1 className="flex min-h-10 min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xl leading-tight font-semibold tracking-tight md:text-[1.375rem]">
        <span>
          {saved ? td("title", { type: name, number: saved.number }) : tf("newTitle", { type: name })}
          {hasHelp && (
            <Popover>
              <PopoverTrigger
                render={<Button variant="ghost" size="icon-xs" className="ml-1.5 align-middle" />}
                aria-label={t("helpLabel")}
              >
                <CircleHelp />
              </PopoverTrigger>
              <PopoverContent className="w-80 text-sm font-normal tracking-normal text-pretty">
                {t(`help.${type}`)}
              </PopoverContent>
            </Popover>
          )}
        </span>
        {saved && <DocumentStatusBadge type={type} status={saved.status} />}
      </h1>
    </div>
  );
}
