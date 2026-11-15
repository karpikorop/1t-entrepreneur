/** Typed text as a decimal: a comma becomes a dot, spaces are dropped. */
export const toDecimalText = (value: string): string => value.replace(",", ".").replace(/\s/g, "");

/** A number that is zero or more, written with digits and an optional fraction. */
export const isDecimal = (value: string): boolean => /^\d+(\.\d+)?$/.test(value);
