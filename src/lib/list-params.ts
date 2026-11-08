import { z } from "zod";

export const PAGE_SIZE = 50;

export type SearchParams = Record<string, string | string[] | undefined>;

/** The first value of a URL parameter without spaces around it. Empty text counts as missing. */
export function paramValue(params: SearchParams, key: string): string | undefined {
  const raw = params[key];
  return (Array.isArray(raw) ? raw[0] : raw)?.trim() || undefined;
}

const pageValue = z.coerce.number().int().min(1).catch(1);

/** Page number from the URL. A wrong value means the first page. */
export const pageParam = (params: SearchParams): number => pageValue.parse(paramValue(params, "page"));
