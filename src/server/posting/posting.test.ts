import { describe, expect, it } from "vitest";
import type { DocumentType } from "@/db/schema";
import { Decimal, allocateAmount } from "@/lib/money";
import { BatchPool, customerReturnPortions, splitByPortions, type BatchPortion } from "./batches";
import { brokenDependents } from "./dependents";
import { buildLedgerDrafts, type PostingDocument, type PostingLine } from "./movements";
import { nextDocumentNumber } from "./numbers";

const d = (value: Decimal.Value) => new Decimal(value);
const plain = (portions: BatchPortion[] | null) =>
  portions?.map((portion) => [portion.batchLineId, portion.quantity.toFixed(3), portion.cost.toFixed(2)]);

describe("nextDocumentNumber", () => {
  it("keeps the prefix and leading zeros and starts at 1", () => {
    expect(nextDocumentNumber(null)).toBe("1");
    expect(nextDocumentNumber("9")).toBe("10");
    expect(nextDocumentNumber("ТД00001234")).toBe("ТД00001235");
    expect(nextDocumentNumber("ТД99")).toBe("ТД100");
    expect(nextDocumentNumber("АБ")).toBe("АБ1");
  });
});

describe("buildLedgerDrafts", () => {
  const line: PostingLine = {
    id: "line",
    lineNo: 1,
    productId: "product",
    quantity: "2.000",
    price: "5.0000",
    amount: "10.00",
    unitCost: null,
  };
  const document = (type: DocumentType, total: string, extra: Partial<PostingDocument> = {}): PostingDocument => ({
    id: "doc",
    number: "1",
    type,
    date: new Date("2026-08-03T10:00:00Z"),
    seq: 1,
    status: "posted",
    counterpartyId: "client",
    warehouseId: "w1",
    targetWarehouseId: null,
    cashAccountId: "cash",
    baseDocumentId: "base",
    total,
    ...extra,
  });
  const summary = (doc: PostingDocument) => {
    const drafts = buildLedgerDrafts(doc, [line]);
    return {
      stock: drafts.stock.map((row) => `${row.warehouseId} ${row.quantity}`),
      debt: drafts.debt.map((row) => `${row.debtDocumentId} ${row.amount}`),
      cash: drafts.cash.map((row) => row.amount),
    };
  };

  it("writes the signs from the posting table for every type", () => {
    expect(summary(document("sale", "10.00"))).toEqual({ stock: ["w1 -2.000"], debt: ["doc 10.00"], cash: [] });
    expect(summary(document("purchase", "10.00"))).toEqual({ stock: ["w1 2.000"], debt: ["doc -10.00"], cash: [] });
    expect(summary(document("customer_return", "10.00"))).toEqual({
      stock: ["w1 2.000"],
      debt: ["base -10.00"],
      cash: [],
    });
    expect(summary(document("supplier_return", "10.00"))).toEqual({
      stock: ["w1 -2.000"],
      debt: ["base 10.00"],
      cash: [],
    });
    expect(summary(document("customer_payment", "7.00", { warehouseId: null }))).toEqual({
      stock: [],
      debt: ["base -7.00"],
      cash: ["7.00"],
    });
    expect(summary(document("supplier_payment", "7.00", { warehouseId: null, baseDocumentId: null }))).toEqual({
      stock: [],
      debt: ["null 7.00"],
      cash: ["-7.00"],
    });
    expect(summary(document("customer_refund", "7.00", { warehouseId: null }))).toEqual({
      stock: [],
      debt: ["base 7.00"],
      cash: ["-7.00"],
    });
    expect(summary(document("supplier_refund", "7.00", { warehouseId: null, baseDocumentId: null }))).toEqual({
      stock: [],
      debt: ["null -7.00"],
      cash: ["7.00"],
    });
    expect(summary(document("transfer", "0.00", { targetWarehouseId: "w2" }))).toEqual({
      stock: ["w1 -2.000", "w2 2.000"],
      debt: [],
      cash: [],
    });
    expect(summary(document("write_off", "0.00"))).toEqual({ stock: ["w1 -2.000"], debt: [], cash: [] });
    expect(summary(document("surplus", "0.00"))).toEqual({ stock: ["w1 2.000"], debt: [], cash: [] });
    expect(summary(document("cash_adjustment", "-300.00", { warehouseId: null }))).toEqual({
      stock: [],
      debt: [],
      cash: ["-300.00"],
    });
    expect(summary(document("opening_debt", "-50.00", { warehouseId: null }))).toEqual({
      stock: [],
      debt: ["doc -50.00"],
      cash: [],
    });
    expect(summary(document("sale", "0.00")).debt).toEqual([]);
  });
});

describe("batches", () => {
  it("takes the oldest batches first and keeps every cent", () => {
    const pool = new BatchPool();
    pool.add("a", d(3), d(10));
    pool.add("b", d(5), d(20));

    const first = pool.takeFifo(d(1));
    const second = pool.takeFifo(d(1));
    const third = pool.takeFifo(d(3));
    expect(plain(first)).toEqual([["a", "1.000", "3.33"]]);
    expect(plain(second)).toEqual([["a", "1.000", "3.34"]]);
    expect(plain(third)).toEqual([
      ["a", "1.000", "3.33"],
      ["b", "2.000", "8.00"],
    ]);
    expect(pool.takeFifo(d(4))).toBeNull();
    expect(plain(pool.takeFrom(["b"], d(3)))).toEqual([["b", "3.000", "12.00"]]);

    expect(splitByPortions(d("10.00"), third ?? []).map(String)).toEqual(["3.33", "6.67"]);
    expect(allocateAmount("0.10", ["1", "1", "1"]).map(String)).toEqual(["0.03", "0.04", "0.03"]);
  });

  it("puts a customer return back into the batches and cost the sale took", () => {
    const taken: BatchPortion[] = [
      { batchLineId: "a", quantity: d(1), cost: d("3.33") },
      { batchLineId: "b", quantity: d(2), cost: d("8.00") },
    ];
    const first = customerReturnPortions(taken, [], d(2));
    expect(plain(first)).toEqual([
      ["a", "1.000", "3.33"],
      ["b", "1.000", "4.00"],
    ]);
    expect(plain(customerReturnPortions(taken, first ?? [], d(1)))).toEqual([["b", "1.000", "4.00"]]);
    expect(customerReturnPortions(taken, first ?? [], d(2))).toBeNull();
  });
});

describe("brokenDependents", () => {
  it("blocks unposting, moving past a dependent, or changing the counterparty", () => {
    const base = { id: "sale", date: new Date("2026-08-03T10:00:00Z"), seq: 5, counterpartyId: "client" };
    const payment = { id: "payment", date: new Date("2026-08-04T10:00:00Z"), seq: 9, counterpartyId: "client" };
    const sameMomentReturn = { id: "return", date: base.date, seq: 6, counterpartyId: "client" };

    expect(brokenDependents(base, true, [payment, sameMomentReturn])).toEqual([]);
    expect(brokenDependents(base, false, [payment])).toEqual(["payment"]);
    expect(brokenDependents({ ...base, date: payment.date }, true, [payment, sameMomentReturn])).toEqual(["return"]);
    expect(brokenDependents({ ...base, date: new Date("2026-08-05T10:00:00Z") }, true, [payment])).toEqual(["payment"]);
    expect(brokenDependents({ ...base, counterpartyId: "other" }, true, [payment])).toEqual(["payment"]);
  });
});
