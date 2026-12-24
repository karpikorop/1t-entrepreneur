import type { ReactNode } from "react";

/** How a row looks when it is not plain data. */
export type RowTone = "draft" | "deleted" | "strong" | "child";

export interface GridColumn<T> {
  key: string;
  title: string;
  render: (row: T) => ReactNode;
  /** The content of the header cell. Without it the header shows the title. */
  header?: ReactNode;
  /** The order of the rows by this column. The page sorts the rows, the grid only tells it to screen readers. */
  sort?: "asc" | "desc" | null;
  align?: "left" | "center" | "right";
  width?: number;
  minWidth?: number;
  /** The column takes the free width of the table. */
  grow?: boolean;
  /** The column stays in place when the table scrolls sideways. */
  pinned?: "left" | "right";
  resizable?: boolean;
  /** The column has only buttons, so it is not printed. */
  screenOnly?: boolean;
  edit?: GridEdit<T>;
  /**
   * The place of the value in the card of a row on a phone. The title is the first line, "aside" is on its right,
   * "text" is the line under it, "footer" is the last line. A column without a place goes to the list of values.
   */
  card?: "title" | "aside" | "text" | "subtitle" | "footer" | "hidden";
  /** The content for the card, when it is not the same as in the table. */
  renderCard?: (row: T) => ReactNode;
}

/** Makes the cells of a column editable in place. */
export interface GridEdit<T> {
  /** The text that the editor starts with, or the value of the chosen option. */
  value: (row: T) => string;
  /** With options the editor is a list, without them it is a text field. */
  options?: { value: string; label: string }[];
}

export interface GridPaging {
  page: number;
  pageSize: number;
  total: number;
  /** The shown rows and the number of all rows, for example "1–50 of 200". */
  text: (range: { from: number; to: number; total: number }) => string;
  onChange: (page: number) => void;
}
