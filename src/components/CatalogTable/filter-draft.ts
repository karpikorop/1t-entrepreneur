import { type ColumnKind, rangeValue, readList, readRange } from "@/lib/table-params";

/** What the user typed or chose in the filter of one column. Only the part for the kind of the column is used. */
export interface FilterDraft {
  text: string;
  range: { from: string; to: string };
  selected: string[];
}

/** Reads the filter of a column from the URL text. */
export const readFilterDraft = (value = ""): FilterDraft => ({
  text: value,
  range: readRange(value),
  selected: readList(value),
});

/** The filter as URL text, or `null` when it is empty. */
export function getFilterValue(kind: ColumnKind, { text, range, selected }: FilterDraft): string | null {
  if (kind === "number") {
    return rangeValue(range.from, range.to);
  }
  return (kind === "text" ? text.trim() : selected.join(",")) || null;
}
