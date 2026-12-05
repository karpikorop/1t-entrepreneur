/** The catalogs of this page, in the order of their tabs. */
export const otherCatalogs = [
  "warehouses",
  "cashAccounts",
  "employees",
  "priceCategories",
  "units",
  "currencies",
] as const;

export type OtherCatalog = (typeof otherCatalogs)[number];

export const TAB_PARAM = "tab";
