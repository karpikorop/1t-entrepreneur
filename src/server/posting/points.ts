import { sql } from "drizzle-orm";
import { documents } from "@/db/schema";

/** Position of a document in time: date, then creation order. */
export interface Point {
  date: Date;
  seq: number;
}

export function isBefore(a: Point, b: Point): boolean {
  if (a.date.getTime() !== b.date.getTime()) return a.date < b.date;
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
