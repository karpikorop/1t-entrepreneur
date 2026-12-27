import { useState } from "react";
import { type ServerRows, useServerRows } from "@/components/grid/use-server-rows";

export interface CatalogList<T> extends ServerRows<T> {
  query: string | null;
  showArchived: boolean;
  search: (query: string | null) => void;
  setShowArchived: (showArchived: boolean) => void;
}

/** The rows of a catalog, with the search and the archive choice above its table. Another catalog starts without them. */
export function useCatalogList<T>(catalog: string): CatalogList<T> {
  const defaults = { catalog, query: null, showArchived: false };
  const [saved, setChoices] = useState<{ catalog: string; query: string | null; showArchived: boolean }>(defaults);
  const choices = saved.catalog === catalog ? saved : defaults;
  const { query, showArchived } = choices;

  const params = new URLSearchParams({ ...(query && { q: query }), ...(showArchived && { archived: "1" }) });
  const list = useServerRows<T>(`/app/catalogs/${catalog}/rows?${params}`);

  return {
    ...list,
    query,
    showArchived,
    search: (next) => setChoices({ ...choices, query: next }),
    setShowArchived: (next) => setChoices({ ...choices, showArchived: next }),
  };
}
