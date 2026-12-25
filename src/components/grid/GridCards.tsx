"use client";

import type { ReactNode } from "react";
import { WholeTextContext } from "@/components/TruncatedText";
import { cn } from "@/lib/utils";
import { isOnControl } from "./is-on-control";
import type { GridColumn, RowTone } from "./types";

interface GridCardsProps<T> {
  rows: T[];
  columns: GridColumn<T>[];
  rowTone?: (row: T) => RowTone | undefined;
  onCardClick?: (row: T) => void;
}

const toneClass: Record<RowTone, string> = {
  draft: "",
  deleted: "opacity-60",
  strong: "bg-muted",
  child: "ml-5 border-dashed",
};

const isEmpty = (content: ReactNode): boolean =>
  content === null || content === undefined || content === "" || content === false;

function renderInCard<T>(column: GridColumn<T>, row: T): ReactNode {
  return (column.renderCard ?? column.render)(row);
}

interface CardValuesProps<T> {
  lines: { column: GridColumn<T>; content: ReactNode }[];
  className: string;
}

function CardValues<T>({ lines, className }: CardValuesProps<T>) {
  return (
    lines.length > 0 && (
      <dl className={cn("grid gap-x-4 gap-y-2.5", className)}>
        {lines.map(({ column, content }) => (
          <div key={column.key} className="flex min-w-0 flex-col justify-end">
            <dt className="text-xs text-muted-foreground">{column.title}</dt>
            <dd className="text-sm">{content}</dd>
          </div>
        ))}
      </dl>
    )
  );
}

/** The rows of a table as cards, for screens that are too narrow for columns. */
export function GridCards<T extends { id: string }>({ rows, columns, rowTone, onCardClick }: GridCardsProps<T>) {
  const getColumnsInPlace = (place: GridColumn<T>["card"]) => columns.filter((column) => column.card === place);
  const titles = getColumnsInPlace("title");
  const asides = getColumnsInPlace("aside");
  const texts = getColumnsInPlace("text");
  const subtitles = getColumnsInPlace("subtitle");
  const footers = getColumnsInPlace("footer");
  const values = getColumnsInPlace(undefined);

  return (
    <WholeTextContext value={true}>
      <ul className="flex flex-col gap-2">
        {rows.map((row) => {
          const tone = rowTone?.(row);
          const renderFilled = (from: GridColumn<T>[]) =>
            from
              .map((column) => ({ column, content: renderInCard(column, row) }))
              .filter(({ content }) => !isEmpty(content));
          const words = renderFilled(texts);
          const lines = renderFilled(values);
          const notes = renderFilled(subtitles);

          return (
            <li
              key={row.id}
              onClick={
                onCardClick &&
                ((event) => {
                  if (!isOnControl(event.target)) {
                    onCardClick(row);
                  }
                })
              }
              className={cn(
                "rounded-xl border p-3.5 break-words",
                onCardClick && "cursor-pointer transition-colors active:bg-accent",
                tone && toneClass[tone],
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div
                  className={cn("flex min-w-0 flex-1 flex-col gap-1 font-medium", tone === "deleted" && "line-through")}
                >
                  {titles.map((column) => (
                    <div key={column.key} className="min-w-0">
                      {renderInCard(column, row)}
                    </div>
                  ))}
                </div>
                {asides.length > 0 && (
                  <div className="flex shrink-0 items-center gap-2 font-medium">
                    {asides.map((column) => (
                      <div key={column.key}>{renderInCard(column, row)}</div>
                    ))}
                  </div>
                )}
              </div>

              {words.length > 0 && (
                <div className="mt-1.5 flex flex-wrap text-sm">
                  {words.map(({ column, content }) => (
                    <div
                      key={column.key}
                      className="min-w-0 not-first:text-muted-foreground not-first:before:mx-1.5 not-first:before:content-['·']"
                    >
                      {content}
                    </div>
                  ))}
                </div>
              )}

              {notes.length > 0 && (
                <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.8125rem] text-muted-foreground">
                  {notes.map(({ column, content }) => (
                    <div key={column.key} className="min-w-0">
                      {content}
                    </div>
                  ))}
                </div>
              )}

              {lines.length > 0 && (
                <div className="mt-3 flex flex-col gap-2.5 border-t pt-3">
                  <CardValues
                    lines={lines.filter(({ column }) => column.align === "right")}
                    className="grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))]"
                  />
                  <CardValues lines={lines.filter(({ column }) => column.align !== "right")} className="grid-cols-2" />
                </div>
              )}

              {footers.map((column) => (
                <div key={column.key} className="mt-3">
                  {renderInCard(column, row)}
                </div>
              ))}
            </li>
          );
        })}
      </ul>
    </WholeTextContext>
  );
}
