import { type RefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PAGE_SIZE } from "@/lib/list-params";
import { buildRowsHref, type RowsPage, type RowsRequest } from "@/lib/table-query";
import { useIsDesktop } from "@/lib/use-is-desktop";

/** What the grid on a wide screen can do for the page around it. */
export interface ServerGridHandle {
  /** Loads the rows in the grid again. The promise ends when the new rows are in place. */
  reload: () => Promise<void>;
  resetFilters: () => void;
}

/** A list that the server filters, sorts and sends in parts. */
export interface ServerRows<T> {
  /** The URL of the rows with the choices that the user made outside of the table. */
  href: string;
  /** The rows that are loaded, in their order. */
  rows: T[];
  /** The number of all rows that match the filters. `null` until the first rows come. */
  total: number | null;
  /** The shown rows belong to an older choice of the user. */
  isStale: boolean;
  isFailed: boolean;
  /** The user filters a column of the table. */
  isFiltered: boolean;
  /** Loads a part of the list for the grid. `null` when it failed. */
  loadRows: (request: RowsRequest) => Promise<RowsPage<T> | null>;
  /** Loads more cards on a phone. */
  showMore: () => void;
  reload: () => Promise<void>;
  resetFilters: () => void;
  gridRef: RefObject<ServerGridHandle | null>;
}

interface LoadedRows<T> {
  href: string | null;
  /** The sort and the filters of the grid that these rows belong to. */
  query: string;
  isFiltered: boolean;
  /** The loaded parts by the index of their first row. */
  parts: Record<number, T[]>;
  /** The first rows of the parts that did not load. */
  failed: number[];
  total: number | null;
}

const getQuery = ({ sortModel, filterModel }: RowsRequest): string => JSON.stringify([sortModel, filterModel]);

async function fetchRows<T>(href: string, request: RowsRequest): Promise<RowsPage<T>> {
  /** An expired session answers with a redirect to the login page. */
  const response = await fetch(buildRowsHref(href, request), { cache: "no-store", redirect: "error" });
  if (!response.ok) {
    throw new Error(`Rows were not loaded: ${response.status}`);
  }
  return response.json();
}

/** Loads the rows of a list: the parts that the grid asks for, or the first cards on a phone. */
export function useServerRows<T>(href: string): ServerRows<T> {
  const isDesktop = useIsDesktop();
  const [loaded, setLoaded] = useState<LoadedRows<T>>({
    href: null,
    query: "",
    isFiltered: false,
    parts: {},
    failed: [],
    total: null,
  });
  const [cardCount, setCardCount] = useState(PAGE_SIZE);
  const latestList = useRef("");
  const gridRef = useRef<ServerGridHandle | null>(null);

  const loadRows = useCallback(
    async (request: RowsRequest) => {
      const query = getQuery(request);
      const list = href + query;
      latestList.current = list;

      const page = await fetchRows<T>(href, request).catch(() => null);
      if (latestList.current !== list) {
        return page;
      }

      setLoaded((current) => {
        const isSameList = current.href === href && current.query === query;
        const parts = isSameList ? current.parts : {};
        const failed = isSameList ? current.failed.filter((startRow) => startRow !== request.startRow) : [];

        return {
          href,
          query,
          isFiltered: Object.keys(request.filterModel).length > 0,
          parts: page ? { ...parts, [request.startRow]: page.rows } : parts,
          failed: page ? failed : [...failed, request.startRow],
          total: page?.total ?? current.total,
        };
      });
      return page;
    },
    [href],
  );

  const loadCards = useCallback(async () => {
    await loadRows({ startRow: 0, endRow: cardCount, sortModel: [], filterModel: {} });
  }, [loadRows, cardCount]);

  useEffect(() => {
    if (isDesktop === false) {
      void loadCards();
    }
  }, [isDesktop, loadCards]);

  return {
    href,
    rows: useMemo(() => Object.values(loaded.parts).flat(), [loaded.parts]),
    total: loaded.total,
    isStale: loaded.href !== href,
    isFailed: loaded.failed.length > 0,
    isFiltered: loaded.isFiltered,
    loadRows,
    showMore: () => setCardCount((count) => count + PAGE_SIZE),
    reload: () => gridRef.current?.reload() ?? loadCards(),
    resetFilters: () => gridRef.current?.resetFilters(),
    gridRef,
  };
}
