import type { GridApi, IDatasource } from "ag-grid-community";
import type { RowsPage, RowsRequest } from "@/lib/table-query";

/** Ends when no cell is being edited. New rows under an open editor could put another record into its row. */
function waitForEditor(api: GridApi): Promise<void> {
  return new Promise((resolve) => {
    if (api.getEditingCells().length === 0) {
      resolve();
      return;
    }

    const finish = () => {
      api.removeEventListener("cellEditingStopped", finish);
      resolve();
    };
    api.addEventListener("cellEditingStopped", finish);
  });
}

const isLoading = (api: GridApi): boolean =>
  Object.values<{ pageStatus: string }>(api.getCacheBlockState()).some(
    ({ pageStatus }) => pageStatus === "loading" || pageStatus === "needsLoading",
  );

export interface RowLoaderContext {
  loadRows: (request: RowsRequest) => Promise<RowsPage<unknown> | null>;
}

/**
 * Gives the grid the rows of one list, part by part, and loads the kept parts again when the list changes.
 * The function that loads the rows comes from the context of the grid.
 */
export function createRowLoader() {
  let reloads: (() => void)[] = [];

  const endReloads = () => {
    reloads.forEach((end) => end());
    reloads = [];
  };

  const reload = (api: GridApi) =>
    new Promise<void>((resolve) => {
      reloads.push(resolve);
      api.refreshInfiniteCache();
    });

  const datasource: IDatasource = {
    getRows: async ({ api, context, startRow, endRow, sortModel, filterModel, successCallback, failCallback }) => {
      const isReload = reloads.length > 0;
      if (isReload) {
        await waitForEditor(api);
      }

      const { loadRows }: RowLoaderContext = context;
      const page = await loadRows({ startRow, endRow, sortModel, filterModel });
      if (api.isDestroyed()) {
        return;
      }
      if (!page) {
        failCallback();
      } else {
        if (isReload) {
          await waitForEditor(api);
        }

        const isChanged = api.isLastRowIndexKnown() && api.getInfiniteRowCount() !== page.total;
        successCallback(page.rows, page.total);

        /** Somebody added or deleted a record, so the rows in the other parts have moved. */
        if (isChanged && !isReload) {
          void reload(api);
        }
      }

      if (!isLoading(api)) {
        endReloads();
      }
    },
    destroy: endReloads,
  };

  return { datasource, reload };
}
