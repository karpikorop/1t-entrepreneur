/** An ILIKE pattern that finds the text anywhere. `%` and `_` in the text match only themselves. */
export const containing = (text: string): string => `%${text.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
