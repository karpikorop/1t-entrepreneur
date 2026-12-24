import { useRef } from "react";

/** Radix gives the focus back only to a trigger button. A window that opens from code has none, so it uses this. */
export function useFocusReturn() {
  const opener = useRef<Element | null>(null);

  const rememberFocus = () => {
    opener.current = document.activeElement;
  };

  const returnFocus = (event: Event) => {
    event.preventDefault();
    if (opener.current instanceof HTMLElement) {
      opener.current.focus();
    }
  };

  return { rememberFocus, returnFocus };
}
