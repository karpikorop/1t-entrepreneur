"use client";

import { ChevronsDownUp, ChevronsUpDown, Columns3, Printer } from "lucide-react";
import { useTranslations } from "next-intl";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { LabeledCheckbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip } from "@/components/ui/tooltip";
import type { ReportColumn } from "@/lib/report";

interface ColumnsMenuProps {
  columns: ReportColumn[];
  hiddenKeys: string[];
  onChange: (hiddenKeys: string[]) => void;
}

/** A button with a checkbox for each column and one for all of them. A column without a check is hidden. */
function ColumnsMenu({ columns, hiddenKeys, onChange }: ColumnsMenuProps) {
  const t = useTranslations("reports.pick");
  const keys = columns.map((column) => column.key);
  const shownCount = keys.filter((key) => !hiddenKeys.includes(key)).length;
  const hasAll = shownCount === keys.length;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline">
          <Columns3 />
          <span className="max-sm:sr-only">{t("columns")}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-60">
        <LabeledCheckbox
          label={t("allColumns")}
          checked={hasAll ? true : shownCount > 0 ? "indeterminate" : false}
          onChange={() => onChange(hasAll ? keys : [])}
          className="border-b pb-1.5 font-medium"
        />
        <div className="pt-1.5">
          {columns.map((column) => (
            <LabeledCheckbox
              key={column.key}
              label={column.title}
              checked={!hiddenKeys.includes(column.key)}
              onChange={(checked) =>
                onChange(checked ? hiddenKeys.filter((key) => key !== column.key) : [...hiddenKeys, column.key])
              }
            />
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

interface ReportToolbarProps {
  title: string;
  /** The report has a table, so it can be printed. */
  printable: boolean;
  /** How many rows the user chose to print. Zero prints all rows. */
  chosenCount: number;
  /** Shows the buttons that open and close all rows. */
  expandable: boolean;
  onOpenAll: () => void;
  onCloseAll: () => void;
  /** Shows the columns menu. */
  columns?: ColumnsMenuProps;
}

/** The title of a report and its buttons. */
export function ReportToolbar({
  title,
  printable,
  chosenCount,
  expandable,
  columns,
  onOpenAll,
  onCloseAll,
}: ReportToolbarProps) {
  const t = useTranslations("reports");

  return (
    <PageHeader title={title}>
      {expandable && (
        <div className="flex">
          <Tooltip label={t("expandAll")}>
            <Button variant="ghost" size="icon" aria-label={t("expandAll")} onClick={onOpenAll}>
              <ChevronsUpDown />
            </Button>
          </Tooltip>
          <Tooltip label={t("collapseAll")}>
            <Button variant="ghost" size="icon" aria-label={t("collapseAll")} onClick={onCloseAll}>
              <ChevronsDownUp />
            </Button>
          </Tooltip>
        </div>
      )}
      {columns && <ColumnsMenu {...columns} />}
      <Button variant="outline" disabled={!printable} onClick={() => window.print()}>
        <Printer />
        {chosenCount > 0 ? t("pick.printSelected", { count: chosenCount }) : t("filters.print")}
      </Button>
    </PageHeader>
  );
}
