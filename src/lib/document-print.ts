import type { DocumentStatus, DocumentType } from "@/db/schema";

/** A side of a printed document with its details. */
export interface PrintParty {
  name: string;
  edrpou: string | null;
  ipn: string | null;
  address: string | null;
  phone: string | null;
  bankDetails: string | null;
}

export type PrintPartyRole = "supplier" | "buyer" | "sender" | "recipient" | "organization";
export type PrintWarehouse = "warehouse" | "fromWarehouse" | "toWarehouse";
export type PrintSigner = "released" | "received" | "handedOver" | "accepted" | "responsible";

/** What the printed sheet of one document type shows. */
interface PrintFormConfig {
  /** The sides in the order of the sheet: what the sheet calls each side and who it is. */
  parties: { role: PrintPartyRole; side: "firm" | "counterparty" }[];
  warehouses: PrintWarehouse[];
  /** The sheet shows prices, amounts and the total in words. */
  priced: boolean;
  signers: PrintSigner[];
}

const firmOnly: PrintFormConfig["parties"] = [{ role: "organization", side: "firm" }];

/** Document types that have a printed sheet. */
const printForms = {
  sale: {
    parties: [
      { role: "supplier", side: "firm" },
      { role: "buyer", side: "counterparty" },
    ],
    warehouses: ["warehouse"],
    priced: true,
    signers: ["released", "received"],
  },
  purchase: {
    parties: [
      { role: "supplier", side: "counterparty" },
      { role: "buyer", side: "firm" },
    ],
    warehouses: ["warehouse"],
    priced: true,
    signers: ["handedOver", "accepted"],
  },
  customer_return: {
    parties: [
      { role: "sender", side: "counterparty" },
      { role: "recipient", side: "firm" },
    ],
    warehouses: ["warehouse"],
    priced: true,
    signers: ["handedOver", "accepted"],
  },
  supplier_return: {
    parties: [
      { role: "sender", side: "firm" },
      { role: "recipient", side: "counterparty" },
    ],
    warehouses: ["warehouse"],
    priced: true,
    signers: ["released", "received"],
  },
  transfer: {
    parties: firmOnly,
    warehouses: ["fromWarehouse", "toWarehouse"],
    priced: false,
    signers: ["released", "received"],
  },
  write_off: { parties: firmOnly, warehouses: ["warehouse"], priced: false, signers: ["responsible"] },
  surplus: { parties: firmOnly, warehouses: ["warehouse"], priced: false, signers: ["responsible"] },
} satisfies Partial<Record<DocumentType, PrintFormConfig>>;

export type PrintableDocumentType = keyof typeof printForms;
export type DocumentPrintForm = PrintFormConfig & { type: PrintableDocumentType };

const isPrintableType = (type: DocumentType): type is PrintableDocumentType => type in printForms;

/** The printed sheet of a document. `null` when the document cannot be printed. */
export function getDocumentPrintForm(document: {
  type: DocumentType;
  status: DocumentStatus;
}): DocumentPrintForm | null {
  if (document.status === "deleted" || !isPrintableType(document.type)) {
    return null;
  }
  return { ...printForms[document.type], type: document.type };
}
