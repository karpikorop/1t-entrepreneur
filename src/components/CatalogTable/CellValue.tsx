"use client";

import { useTranslations } from "next-intl";
import { Amount } from "@/components/Amount";
import { Hint } from "@/components/Hint";
import { TruncatedText } from "@/components/TruncatedText";
import { Badge } from "@/components/ui/badge";
import type { CatalogColumn } from "./types";
import type { FailedEdit } from "./use-cell-edits";

interface CellValueProps {
  column: Pick<CatalogColumn<never>, "kind" | "options" | "format">;
  value: string | null;
  /** Shows instead of the value, with the reason why it is not saved. */
  failed?: FailedEdit;
  hint?: string | null;
}

export function CellValue({ column, value, failed, hint }: CellValueProps) {
  const t = useTranslations("catalogs");
  const shown = failed?.text ?? value;
  const option = column.options?.find((item) => item.value === shown);
  const text = option?.label ?? (column.kind === "select" && !failed ? null : shown);

  if (failed) {
    return (
      <Hint label={failed.error}>
        <span className="flex h-7 max-w-full min-w-10 items-center rounded-sm bg-tone-red-soft px-1.5 text-tone-red ring-1 ring-destructive/50">
          <span className="overflow-hidden whitespace-nowrap">{text}</span>
          <span className="sr-only">{failed.error}</span>
        </span>
      </Hint>
    );
  }
  if (column.kind === "boolean") {
    return <Badge variant={value === "true" ? "green" : "gray"}>{t(value === "true" ? "yes" : "no")}</Badge>;
  }
  if (!text) {
    return null;
  }
  if (option?.color) {
    return <Badge variant={option.color}>{text}</Badge>;
  }
  if (column.kind === "number") {
    return column.format ? <Amount value={text} kind={column.format} /> : <span className="tabular-nums">{text}</span>;
  }
  return <TruncatedText text={text} hint={hint} />;
}
