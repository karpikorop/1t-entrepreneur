const PRICE_PREFIX = "price-";

/** The table column with the prices of one price category. */
export const priceAccessor = (priceCategoryId: string): string => `${PRICE_PREFIX}${priceCategoryId}`;

/** The price category of a price column, or `null` for any other column. */
export const priceCategoryOf = (accessor: string): string | null =>
  accessor.startsWith(PRICE_PREFIX) ? accessor.slice(PRICE_PREFIX.length) : null;
