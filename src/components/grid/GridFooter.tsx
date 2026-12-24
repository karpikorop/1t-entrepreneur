"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import type { GridPaging } from "./types";

/** The range of the shown rows and the buttons that change the page. */
export function GridFooter({ page, pageSize, total, text, onChange }: GridPaging) {
  const t = useTranslations("frame");
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;

  return (
    <div className="flex items-center justify-between gap-3 text-[0.8125rem] text-muted-foreground tabular-nums">
      <span>{text({ from, to: Math.min(page * pageSize, total), total })}</span>
      {pages > 1 && (
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t("previousPage")}
            disabled={page <= 1}
            onClick={() => onChange(page - 1)}
          >
            <ChevronLeft />
          </Button>
          <span className="px-1 whitespace-nowrap">{t("page", { page, pages })}</span>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t("nextPage")}
            disabled={page >= pages}
            onClick={() => onChange(page + 1)}
          >
            <ChevronRight />
          </Button>
        </div>
      )}
    </div>
  );
}
