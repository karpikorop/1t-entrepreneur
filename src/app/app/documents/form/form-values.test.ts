import { describe, expect, it } from "vitest";
import type { DocumentFormValues, FormDocumentType, FormLine } from "@/lib/document-form";
import { buildDocumentFormSchema, buildDocumentInput, emptyLine } from "./form-values";

const empty: DocumentFormValues = {
  date: null,
  counterpartyId: null,
  warehouseId: null,
  targetWarehouseId: null,
  cashAccountId: null,
  priceCategoryId: null,
  releasedById: null,
  baseDocumentId: null,
  paymentDueDate: null,
  externalNumber: "",
  total: "",
  negative: false,
  comment: "",
  lines: [],
};

const buildLine = (patch: Partial<FormLine>): FormLine => ({ ...emptyLine, productId: "p", quantity: "1", ...patch });

function findErrors(type: FormDocumentType, values: Partial<DocumentFormValues>): Record<string, string> {
  const result = buildDocumentFormSchema(type).safeParse({ ...empty, ...values });
  return Object.fromEntries((result.error?.issues ?? []).map(({ path, message }) => [path.join("."), message]));
}

describe("document form", () => {
  it("asks for the header fields of the document type", () => {
    expect(findErrors("sale", {})).toEqual({ counterpartyId: "required", warehouseId: "required" });
    expect(findErrors("transfer", { warehouseId: "w", targetWarehouseId: "w" })).toEqual({
      targetWarehouseId: "sameWarehouse",
    });

    const payment = { counterpartyId: "c", cashAccountId: "a" };
    expect(findErrors("customer_payment", payment)).toEqual({ total: "required" });
    expect(findErrors("customer_payment", { ...payment, total: "1.2.3" })).toEqual({ total: "invalidNumber" });
    expect(findErrors("customer_payment", { ...payment, total: "0.004" })).toEqual({ total: "positiveNumber" });
    expect(findErrors("customer_payment", { ...payment, total: "0.005" })).toEqual({});
  });

  it("checks the numbers of the lines that have a product", () => {
    const lines = [buildLine({ quantity: "0.0004" }), buildLine({ quantity: "x", price: "5" }), emptyLine];

    expect(findErrors("purchase", { counterpartyId: "c", warehouseId: "w", lines })).toEqual({
      "lines.0.quantity": "positiveNumber",
      "lines.0.price": "invalidNumber",
      "lines.1.quantity": "invalidNumber",
    });
    expect(findErrors("write_off", { warehouseId: "w", lines: [buildLine({})] })).toEqual({});
  });

  it("builds what the server saves", () => {
    const lines = [buildLine({ price: "2.5" }), emptyLine];
    const line = { productId: "p", quantity: "1" };

    const sale = buildDocumentInput("sale", { ...empty, date: "2026-01-10 12:00:00", lines }, "Europe/Kyiv");
    expect(sale).toMatchObject({ type: "sale", date: new Date("2026-01-10T10:00:00Z"), total: undefined });
    expect(sale.lines).toEqual([{ ...line, price: "2.5" }]);

    expect(buildDocumentInput("surplus", { ...empty, lines }, "UTC").lines).toEqual([{ ...line, unitCost: "2.5" }]);
    expect(buildDocumentInput("transfer", { ...empty, lines }, "UTC").lines).toEqual([line]);
    expect(buildDocumentInput("cash_adjustment", { ...empty, total: "7", negative: true }, "UTC").total).toBe("-7");
  });
});
