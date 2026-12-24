"use client";

import { ArrowDown, ArrowUp, ChevronsUpDown, ListFilter } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface ColumnHeaderProps {
  title: string;
  /** The order of the rows by this column, or `null` when another column sets the order. */
  sort: "asc" | "desc" | null;
  /** Without it the rows cannot be ordered by this column. */
  onSort?: () => void;
  isFiltered: boolean;
  /** The form of the filter. It gets the function that closes the window around the form. */
  filter?: (close: () => void) => ReactNode;
}

export function ColumnHeader({ title, sort, onSort, isFiltered, filter }: ColumnHeaderProps) {
  const t = useTranslations("catalogs.filter");
  const [open, setOpen] = useState(false);

  return (
    <div className="flex max-w-full min-w-0 items-center gap-0.5">
      {onSort ? (
        <button
          type="button"
          onClick={onSort}
          className="flex min-w-0 items-center gap-1 rounded-sm outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <span className="truncate">{title}</span>
          {sort === null && <ChevronsUpDown className="size-3.5 shrink-0 opacity-40" />}
          {sort === "asc" && <ArrowUp className="size-3.5 shrink-0 text-brand" />}
          {sort === "desc" && <ArrowDown className="size-3.5 shrink-0 text-brand" />}
        </button>
      ) : (
        <span className="truncate">{title}</span>
      )}

      {filter && (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger
            aria-label={t("title", { column: title })}
            className={cn(
              "flex size-6 shrink-0 items-center justify-center rounded-md transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50",
              isFiltered ? "bg-brand-soft text-brand-strong" : "opacity-45",
            )}
          >
            <ListFilter className="size-3.5" />
          </PopoverTrigger>
          <PopoverContent className="w-60">{filter(() => setOpen(false))}</PopoverContent>
        </Popover>
      )}
    </div>
  );
}
