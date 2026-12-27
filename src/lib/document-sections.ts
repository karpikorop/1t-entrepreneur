import type { DocumentType } from "@/db/schema";

export type TypeGroup = "sales" | "purchases" | "cash" | "stock" | "opening";

/** The group of each document type. It sets the color of the type icon and groups the types filter. */
export const typeGroup: Record<DocumentType, TypeGroup> = {
  sale: "sales",
  customer_return: "sales",
  purchase: "purchases",
  supplier_return: "purchases",
  customer_payment: "cash",
  supplier_payment: "cash",
  customer_refund: "cash",
  supplier_refund: "cash",
  cash_adjustment: "cash",
  transfer: "stock",
  write_off: "stock",
  surplus: "stock",
  opening_stock: "opening",
  opening_debt: "opening",
};

export const allDocumentTypes = Object.keys(typeGroup) as DocumentType[];

export const typeGroups: TypeGroup[] = ["sales", "purchases", "cash", "stock", "opening"];

export const groupTone = {
  sales: "blue",
  purchases: "green",
  cash: "amber",
  stock: "violet",
  opening: "gray",
} as const satisfies Record<TypeGroup, string>;

export type SectionKey = "all" | "sales" | "purchases" | "cash" | "stock";

export interface DocumentSection {
  key: SectionKey;
  href: string;
  types: readonly DocumentType[];
  /** Which counterparties the counterparty filter offers; `null` hides the filter. */
  counterpartyRole: "customer" | "supplier" | "any" | null;
  hasWarehouse: boolean;
}

export const documentSections: Record<SectionKey, DocumentSection> = {
  all: { key: "all", href: "/app/documents", types: allDocumentTypes, counterpartyRole: "any", hasWarehouse: true },
  sales: {
    key: "sales",
    href: "/app/documents/sales",
    types: ["sale", "customer_return"],
    counterpartyRole: "customer",
    hasWarehouse: true,
  },
  purchases: {
    key: "purchases",
    href: "/app/documents/purchases",
    types: ["purchase", "supplier_return"],
    counterpartyRole: "supplier",
    hasWarehouse: true,
  },
  cash: {
    key: "cash",
    href: "/app/documents/cash",
    types: ["customer_payment", "supplier_payment", "customer_refund", "supplier_refund", "cash_adjustment"],
    counterpartyRole: "any",
    hasWarehouse: false,
  },
  stock: {
    key: "stock",
    href: "/app/documents/stock",
    types: ["transfer", "write_off", "surplus", "opening_stock"],
    counterpartyRole: null,
    hasWarehouse: true,
  },
};

export const isSectionKey = (value: string): value is SectionKey => Object.hasOwn(documentSections, value);

function sectionOfPath(href: string): DocumentSection | undefined {
  const path = href.split("?")[0];
  return Object.values(documentSections).find((section) => section.href === path);
}

/** A list URL that is safe to go back to: only the document lists of this app, never another site. */
export function safeBackHref(back: string | undefined): string | null {
  return back && sectionOfPath(back) ? back : null;
}

/** The section of a list URL, to name the back link. */
export const sectionOfHref = (href: string): DocumentSection => sectionOfPath(href) ?? documentSections.all;

/** Link to a document that remembers the list it was opened from. */
export function documentHref(documentId: string, back: string | null): string {
  const href = `${documentSections.all.href}/${documentId}`;
  return back ? `${href}?back=${encodeURIComponent(back)}` : href;
}

/** The form of a new document. With `base` the document is based on that invoice. */
export function newDocumentHref(type: DocumentType, options: { base?: string; back: string | null }): string {
  const params = new URLSearchParams({ type });
  if (options.base) params.set("base", options.base);
  if (options.back) params.set("back", options.back);
  return `${documentSections.all.href}/new?${params}`;
}

export function editDocumentHref(documentId: string, back: string | null): string {
  const href = `${documentSections.all.href}/${documentId}/edit`;
  return back ? `${href}?back=${encodeURIComponent(back)}` : href;
}
