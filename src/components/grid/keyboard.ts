import type { SuppressHeaderKeyboardEventParams, SuppressKeyboardEventParams } from "ag-grid-community";

const CONTROLS = "a[href], button:not(:disabled), input:not(:disabled, [aria-hidden]), [role=checkbox]";

const findControls = (root: Element | null): HTMLElement[] =>
  [...(root?.querySelectorAll<HTMLElement>(CONTROLS) ?? [])].filter((control) => control.checkVisibility());

/** `true` when Tab from the focused element stays inside `area`, on its next link or button. */
function hasNextControl(area: Element | null, { target, shiftKey }: KeyboardEvent): boolean {
  if (!(target instanceof Node)) {
    return false;
  }

  const side = shiftKey ? Node.DOCUMENT_POSITION_PRECEDING : Node.DOCUMENT_POSITION_FOLLOWING;
  return findControls(area).some((control) => (target.compareDocumentPosition(control) & side) !== 0);
}

const isInControl = ({ target }: KeyboardEvent): boolean =>
  target instanceof Element && target.closest(CONTROLS) !== null;

/** Enter, Space and letters belong to the link or button that has the focus. Arrows belong to the grid. */
const isControlKey = ({ key }: KeyboardEvent): boolean => key === "Enter" || key.length === 1;

/** The keys of a cell that the browser handles itself, without the grid. */
export function isNativeCellKey({ event, editing }: SuppressKeyboardEventParams, isReadOnly: boolean): boolean {
  if (editing) {
    return false;
  }
  if (event.key === "Tab") {
    const cell = event.target instanceof Element ? event.target.closest(".ag-cell") : null;
    return isReadOnly || hasNextControl(cell, event);
  }
  return isInControl(event) && isControlKey(event);
}

/** The keys of a header that the browser handles itself, without the grid. */
export function isNativeHeaderKey({ event }: SuppressHeaderKeyboardEventParams, isReadOnly: boolean): boolean {
  if (event.key === "Tab") {
    const header = event.target instanceof Element ? event.target.closest(".ag-header") : null;
    return isReadOnly || hasNextControl(header, event);
  }
  return isControlKey(event);
}

/** Moves the focus that comes into the grid from above to its first link or button. */
export function focusFirstControl(grid: Element | null): boolean {
  const control = findControls(grid).at(0);
  control?.focus();
  return control !== undefined;
}

/** Chrome stops the Tab key on every scrollable block, and the scrollbars of the grid are such empty blocks. */
export function skipScrollbars(grid: Element | null): void {
  const scrollbars = grid?.querySelectorAll<HTMLElement>(
    ".ag-body-horizontal-scroll-viewport, .ag-body-vertical-scroll-viewport",
  );
  scrollbars?.forEach((scrollbar) => {
    scrollbar.tabIndex = -1;
  });
}
