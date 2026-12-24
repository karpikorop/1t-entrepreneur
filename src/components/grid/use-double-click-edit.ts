import type { CellClickedEvent, GridApi } from "ag-grid-community";
import { useRef } from "react";

const getCellKey = (rowIndex: number | null, columnId: string): string => `${rowIndex}:${columnId}`;

function getEditedCell(api: GridApi | undefined): string | null {
  const cell = api?.getEditingCells()[0];
  return cell ? getCellKey(cell.rowIndex, cell.colId) : null;
}

/**
 * Opens the editor of a cell after two clicks in a row. The click that closes an editor does not count.
 * The grid itself reads the click counter of the browser, which also counts that click and grows without a pause.
 */
export function useDoubleClickEdit() {
  const editedCell = useRef<string | null>(null);
  const clicks = useRef({ cell: "", count: 0 });

  /** Runs before the grid closes the open editor. */
  const rememberEditedCell = (api: GridApi | undefined) => {
    editedCell.current = getEditedCell(api);
  };

  const countClick = ({ api, node, column, rowIndex, event }: CellClickedEvent) => {
    const cell = getCellKey(rowIndex, column.getColId());
    if (editedCell.current === cell) {
      clicks.current = { cell, count: 0 };
      return;
    }

    const isInRow = event instanceof MouseEvent && event.detail > 1 && clicks.current.cell === cell;
    const count = isInRow ? clicks.current.count + 1 : 1;
    clicks.current = { cell, count };

    if (count === 2 && rowIndex !== null && column.isCellEditable(node)) {
      api.startEditingCell({ rowIndex, colKey: column });
    }
  };

  return { rememberEditedCell, countClick };
}
