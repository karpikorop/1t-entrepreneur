import type { BadgeVariant } from "@/components/ui/badge";
import type { Option } from "@/lib/options";
import type { ColumnKind } from "@/lib/table-params";

/** A choice with a color shows as a badge. A hidden choice names the value of a record, but a form does not offer it. */
export interface CatalogOption extends Option {
  color?: BadgeVariant;
  hidden?: boolean;
}

export interface CatalogColumn<T> {
  accessor: string;
  title: string;
  kind: ColumnKind;
  /** The value of the cell: text, a decimal as text, or the value of an option. */
  value: (row: T) => string | null;
  /** More text about the row. A read-only cell shows it when the pointer is over the cell. */
  tooltip?: (row: T) => string | null;
  /** The choices of a `select` column. */
  options?: CatalogOption[];
  /** How a `number` column shows its value. Without it the number shows as it is. */
  format?: "money" | "price" | "quantity";
  width?: number;
  /** An empty value is not saved. */
  required?: boolean;
  placeholder?: string;
  /** `false` makes the cells read-only. A `date` column is always read-only and has no filter. */
  editable?: boolean;
  /** Tells the user why the field is read-only. */
  readOnlyHint?: string;
  /** `false` keeps the field out of the table, or out of the form. */
  inTable?: boolean;
  inForm?: boolean;
}

/** A column without its link to a row: enough to build a form field. */
export type CatalogField = Omit<CatalogColumn<never>, "value" | "tooltip"> & {
  /** The accessor of the field whose value shows as the tooltip of this one. */
  tooltipFrom?: string;
};
