/** `true` when a click on a row landed on a link or a button inside it, which has its own action. */
export const isOnControl = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest("a, button, input, label, [role=checkbox]") !== null;
