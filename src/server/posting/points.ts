import { sql } from "drizzle-orm";
import { documents } from "@/db/schema";
import { PostingError } from "./errors";

/** Position of a document in time: date, then creation order. */
export interface Point {
  date: Date;
  seq: number;
}

/** Date of a posted document, or of one about to be posted. Only a draft may have no date. */
export function postingDate(document: { id: string; date: Date | null }): Date {
  if (!document.date) {
    throw new PostingError("INVALID_DOCUMENT", { documentId: document.id, field: "date" });
  }
  return document.date;
}

export const pointOf = (document: { id: string; date: Date | null; seq: number }): Point => ({
  date: postingDate(document),
  seq: document.seq,
});

export function isBefore(a: Point, b: Point): boolean {
  if (a.date.getTime() !== b.date.getTime()) {
    return a.date < b.date;
  }
  return a.seq < b.seq;
}

export function earliest(a: Point | null, b: Point | null): Point | null {
  if (!a) return b;
  if (!b) return a;
  return isBefore(a, b) ? a : b;
}

/** A point as an SQL row value `(date, seq)`. */
export const pointValue = (point: Point) => sql`(${point.date.toISOString()}::timestamptz, ${point.seq}::bigint)`;

/** `(documents.date, documents.seq) >= point` */
export const documentsFrom = (point: Point) => sql`(${documents.date}, ${documents.seq}) >= ${pointValue(point)}`;
