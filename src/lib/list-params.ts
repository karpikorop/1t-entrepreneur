export const PAGE_SIZE = 50;

export type SearchParams = Record<string, string | string[] | undefined>;

/** The first value of a URL parameter without spaces around it. Empty text counts as missing. */
export function paramValue(params: SearchParams, key: string): string | undefined {
  const raw = params[key];
  return (Array.isArray(raw) ? raw[0] : raw)?.trim() || undefined;
}
