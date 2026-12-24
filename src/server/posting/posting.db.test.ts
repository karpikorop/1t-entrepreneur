import { describe, expect, it } from "vitest";
import type { Tx } from "@/db";
import { documents } from "@/db/schema";
import { type DocumentInput, deleteDocument, prepareBasedOn, saveDocument, unpaidAmount } from "@/server/documents";
import { updateSettings } from "@/server/settings";
import { createPostedDocument, expectValidLedgers, getDay, readBalances, readBatchCost } from "@/test/ledgers";
import { createTestOrganization } from "@/test/organization";
import { loadDocument, postDocument, unpostDocument } from "./service";

describe("posting with a real database", () => {
  it("posts every document type and keeps stock, debt and cash right", async () => {
    const org = await createTestOrganization();
    const { warehouseId, secondWarehouseId, cashAccountId, productId, secondProductId, customerId, supplierId } = org;

    await org.run(async (tx) => {
      await createPostedDocument(tx, {
        type: "opening_stock",
        date: getDay(1),
        warehouseId,
        lines: [{ productId, quantity: "10", unitCost: "5" }],
      });
      const purchaseId = await createPostedDocument(tx, {
        type: "purchase",
        date: getDay(2),
        counterpartyId: supplierId,
        warehouseId,
        lines: [{ productId, quantity: "10", price: "7" }],
      });
      const saleId = await createPostedDocument(tx, {
        type: "sale",
        date: getDay(3),
        counterpartyId: customerId,
        warehouseId,
        lines: [{ productId, quantity: "15", price: "10" }],
      });

      await createPostedDocument(tx, {
        type: "customer_payment",
        date: getDay(4),
        counterpartyId: customerId,
        cashAccountId,
        baseDocumentId: saleId,
        total: "100",
      });
      await createPostedDocument(tx, {
        type: "supplier_payment",
        date: getDay(4, 11),
        counterpartyId: supplierId,
        cashAccountId,
        baseDocumentId: purchaseId,
        total: "70",
      });
      await createPostedDocument(tx, {
        type: "transfer",
        date: getDay(5),
        warehouseId,
        targetWarehouseId: secondWarehouseId,
        lines: [{ productId, quantity: "2" }],
      });
      await createPostedDocument(tx, {
        type: "write_off",
        date: getDay(5, 11),
        warehouseId: secondWarehouseId,
        lines: [{ productId, quantity: "1" }],
      });
      await createPostedDocument(tx, {
        type: "surplus",
        date: getDay(6),
        warehouseId,
        lines: [{ productId: secondProductId, quantity: "4", unitCost: "2" }],
      });
      await createPostedDocument(tx, { type: "cash_adjustment", date: getDay(6), cashAccountId, total: "-10" });
      await createPostedDocument(tx, {
        type: "opening_debt",
        date: getDay(6),
        counterpartyId: customerId,
        total: "25",
      });

      expect(await readBatchCost(tx, saleId)).toBe("-85.00");
      expect(await readBalances(tx)).toEqual({
        stock: {
          [`${productId}:${warehouseId}`]: "3.000",
          [`${productId}:${secondWarehouseId}`]: "1.000",
          [`${secondProductId}:${warehouseId}`]: "4.000",
        },
        debt: { [customerId]: "75.00" },
        cash: { [cashAccountId]: "20.00" },
      });
      await expectValidLedgers(tx);
    });
  });

  it("recalculates the batches of later sales when a purchase moves in time", async () => {
    const org = await createTestOrganization();
    const { warehouseId, productId, customerId, supplierId } = org;

    const buildPurchase = (date: Date, price: string): DocumentInput => ({
      type: "purchase",
      date,
      counterpartyId: supplierId,
      warehouseId,
      lines: [{ productId, quantity: "10", price }],
    });
    const firstPurchase = buildPurchase(getDay(2), "5");
    const backdatedPurchase = buildPurchase(getDay(1), "7");

    const { firstPurchaseId, saleId } = await org.run(async (tx) => ({
      firstPurchaseId: await createPostedDocument(tx, firstPurchase),
      saleId: await createPostedDocument(tx, {
        type: "sale",
        date: getDay(3),
        counterpartyId: customerId,
        warehouseId,
        lines: [{ productId, quantity: "10", price: "10" }],
      }),
    }));
    expect(await org.run((tx) => readBatchCost(tx, saleId))).toBe("-50.00");

    const backdatedId = await org.run((tx) => createPostedDocument(tx, backdatedPurchase));
    expect(await org.run((tx) => readBatchCost(tx, saleId))).toBe("-70.00");

    await org.run((tx) => saveDocument(tx, { ...backdatedPurchase, date: getDay(4) }, { documentId: backdatedId }));
    expect(await org.run((tx) => readBatchCost(tx, saleId))).toBe("-50.00");

    await expect(
      org.run((tx) => saveDocument(tx, { ...firstPurchase, date: getDay(5) }, { documentId: firstPurchaseId })),
    ).rejects.toMatchObject({ code: "NEGATIVE_STOCK" });

    await org.run(async (tx) => {
      expect(await readBatchCost(tx, saleId)).toBe("-50.00");
      await expectValidLedgers(tx);
    });
  });

  it("limits returns and refunds to what the base document allows", async () => {
    const org = await createTestOrganization();
    const { warehouseId, cashAccountId, productId, customerId, supplierId } = org;

    const { purchaseId, saleId } = await org.run(async (tx) => ({
      purchaseId: await createPostedDocument(tx, {
        type: "purchase",
        date: getDay(1),
        counterpartyId: supplierId,
        warehouseId,
        lines: [{ productId, quantity: "10", price: "5" }],
      }),
      saleId: await createPostedDocument(tx, {
        type: "sale",
        date: getDay(2),
        counterpartyId: customerId,
        warehouseId,
        lines: [{ productId, quantity: "4", price: "10" }],
      }),
    }));

    const buildCustomerReturn = (quantity: string): DocumentInput => ({
      type: "customer_return",
      date: getDay(3),
      counterpartyId: customerId,
      warehouseId,
      baseDocumentId: saleId,
      lines: [{ productId, quantity, price: "10" }],
    });
    const returnId = await org.run((tx) => createPostedDocument(tx, buildCustomerReturn("1")));

    await expect(org.run((tx) => createPostedDocument(tx, buildCustomerReturn("4")))).rejects.toMatchObject({
      code: "RETURN_EXCEEDS_BASE",
    });

    await org.run(async (tx) => {
      expect(await readBatchCost(tx, returnId)).toBe("5.00");
      expect((await prepareBasedOn(tx, saleId, "customer_return")).lines).toEqual([
        { productId, quantity: "3.000", price: "10.0000" },
      ]);

      await createPostedDocument(tx, {
        type: "customer_payment",
        date: getDay(4),
        counterpartyId: customerId,
        cashAccountId,
        baseDocumentId: saleId,
        total: "50",
      });
    });

    const buildRefund = (total: string): DocumentInput => ({
      type: "customer_refund",
      date: getDay(5),
      counterpartyId: customerId,
      cashAccountId,
      baseDocumentId: saleId,
      total,
    });
    await expect(org.run((tx) => createPostedDocument(tx, buildRefund("25")))).rejects.toMatchObject({
      code: "REFUND_EXCEEDS_OVERPAYMENT",
      details: { amount: "20.00" },
    });

    await org.run(async (tx) => {
      await createPostedDocument(tx, buildRefund("20"));
      await createPostedDocument(tx, {
        type: "supplier_return",
        date: getDay(6),
        counterpartyId: supplierId,
        warehouseId,
        baseDocumentId: purchaseId,
        lines: [{ productId, quantity: "2", price: "5" }],
      });

      expect(await unpaidAmount(tx, saleId)).toBe("0.00");
      expect(await readBalances(tx)).toEqual({
        stock: { [`${productId}:${warehouseId}`]: "5.000" },
        debt: { [supplierId]: "-40.00" },
        cash: { [cashAccountId]: "30.00" },
      });
      await expectValidLedgers(tx);
    });
  });

  it("keeps dependent documents valid and leaves no movements after unpost or delete", async () => {
    const org = await createTestOrganization();
    const { warehouseId, cashAccountId, productId, customerId, supplierId } = org;

    const { saleId, paymentId } = await org.run(async (tx) => {
      await createPostedDocument(tx, {
        type: "purchase",
        date: getDay(1),
        counterpartyId: supplierId,
        warehouseId,
        lines: [{ productId, quantity: "10", price: "5" }],
      });
      const sale = await createPostedDocument(tx, {
        type: "sale",
        date: getDay(2),
        counterpartyId: customerId,
        warehouseId,
        lines: [{ productId, quantity: "3", price: "10" }],
      });
      const payment = await createPostedDocument(tx, {
        type: "customer_payment",
        date: getDay(3),
        counterpartyId: customerId,
        cashAccountId,
        baseDocumentId: sale,
        total: "30",
      });
      return { saleId: sale, paymentId: payment };
    });

    await expect(org.run((tx) => unpostDocument(tx, saleId))).rejects.toMatchObject({
      code: "HAS_DEPENDENT_DOCUMENTS",
      details: { dependentIds: [paymentId] },
    });
    await expect(org.run((tx) => deleteDocument(tx, saleId))).rejects.toMatchObject({
      code: "HAS_DEPENDENT_DOCUMENTS",
    });

    await org.run(async (tx) => {
      await deleteDocument(tx, paymentId);
      await unpostDocument(tx, saleId);

      const statuses = await tx.select({ id: documents.id, status: documents.status }).from(documents);
      expect(statuses).toEqual(
        expect.arrayContaining([
          { id: saleId, status: "draft" },
          { id: paymentId, status: "deleted" },
        ]),
      );
      expect(await readBalances(tx)).toEqual({
        stock: { [`${productId}:${warehouseId}`]: "10.000" },
        debt: { [supplierId]: "-50.00" },
        cash: {},
      });
      await expectValidLedgers(tx);

      await postDocument(tx, saleId);
      expect(await readBatchCost(tx, saleId)).toBe("-15.00");
      await expectValidLedgers(tx);
    });
  });

  it("blocks negative cash at any moment unless the organization allows it", async () => {
    const org = await createTestOrganization();
    const { cashAccountId, customerId, supplierId } = org;

    const buildSupplierPayment = (date: Date, total: string): DocumentInput => ({
      type: "supplier_payment",
      date,
      counterpartyId: supplierId,
      cashAccountId,
      total,
    });

    await org.run((tx) =>
      createPostedDocument(tx, {
        type: "customer_payment",
        date: getDay(2),
        counterpartyId: customerId,
        cashAccountId,
        total: "100",
      }),
    );

    await expect(
      org.run((tx) => createPostedDocument(tx, buildSupplierPayment(getDay(3), "150"))),
    ).rejects.toMatchObject({
      code: "NEGATIVE_CASH",
    });
    await expect(
      org.run((tx) => createPostedDocument(tx, buildSupplierPayment(getDay(1), "50"))),
    ).rejects.toMatchObject({
      code: "NEGATIVE_CASH",
    });

    await org.run(async (tx) => {
      await updateSettings(tx, { allowNegativeCashAccounts: true });
      await createPostedDocument(tx, buildSupplierPayment(getDay(3), "150"));

      expect((await readBalances(tx)).cash).toEqual({ [cashAccountId]: "-50.00" });
      await expectValidLedgers(tx);
    });
  });

  it("counts amounts from the values it saves and rejects values that round to zero", async () => {
    const org = await createTestOrganization();
    const { warehouseId, cashAccountId, productId, customerId } = org;

    const buildOpeningStock = (quantity: string, unitCost: string): DocumentInput => ({
      type: "opening_stock",
      date: getDay(1),
      warehouseId,
      lines: [{ productId, quantity, unitCost }],
    });
    const readTotal = async (tx: Tx, documentId: string) => (await loadDocument(tx, documentId)).document.total;

    await org.run(async (tx) => {
      const stockId = await createPostedDocument(tx, buildOpeningStock("1000.0004", "1.23456"));
      expect(await readTotal(tx, stockId)).toBe("1234.60");
      expect(await readBatchCost(tx, stockId)).toBe("1234.60");

      await saveDocument(tx, buildOpeningStock("1000.000", "1.2346"), { documentId: stockId });
      expect(await readTotal(tx, stockId)).toBe("1234.60");
    });

    await expect(org.run((tx) => saveDocument(tx, buildOpeningStock("0.0004", "5")))).rejects.toMatchObject({
      code: "INVALID_DOCUMENT",
      details: { field: "quantity" },
    });
    await expect(
      org.run((tx) =>
        saveDocument(tx, {
          type: "customer_payment",
          date: getDay(2),
          counterpartyId: customerId,
          cashAccountId,
          total: "0.004",
        }),
      ),
    ).rejects.toMatchObject({ code: "INVALID_DOCUMENT", details: { field: "total" } });

    await org.run(async (tx) => {
      const { id: freeSaleId } = await saveDocument(tx, {
        type: "sale",
        date: getDay(2),
        counterpartyId: customerId,
        warehouseId,
        lines: [{ productId, quantity: "10", price: "0" }],
      });
      await postDocument(tx, freeSaleId);

      expect(await readTotal(tx, freeSaleId)).toBe("0.00");
      expect(await readBatchCost(tx, freeSaleId)).toBe("-12.35");
      expect(await readBalances(tx)).toEqual({
        stock: { [`${productId}:${warehouseId}`]: "990.000" },
        debt: {},
        cash: {},
      });
      await expectValidLedgers(tx);
    });
  });

  it("posts documents of one organization one at a time", async () => {
    const org = await createTestOrganization();
    const { warehouseId, productId, customerId, supplierId } = org;

    const buildSale = (hour: number): DocumentInput => ({
      type: "sale",
      date: getDay(2, hour),
      counterpartyId: customerId,
      warehouseId,
      lines: [{ productId, quantity: "6", price: "10" }],
    });

    const draftIds = await org.run(async (tx) => {
      await createPostedDocument(tx, {
        type: "purchase",
        date: getDay(1),
        counterpartyId: supplierId,
        warehouseId,
        lines: [{ productId, quantity: "10", price: "5" }],
      });
      return [(await saveDocument(tx, buildSale(10))).id, (await saveDocument(tx, buildSale(11))).id];
    });

    const results = await Promise.allSettled(draftIds.map((id) => org.run((tx) => postDocument(tx, id))));
    expect(results.map((result) => result.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(results.find((result) => result.status === "rejected")).toMatchObject({
      reason: { code: "NEGATIVE_STOCK" },
    });

    const created = await Promise.all(
      Array.from({ length: 5 }, (_, hour) => org.run((tx) => saveDocument(tx, buildSale(12 + hour)))),
    );
    expect(new Set(created.map((document) => document.number)).size).toBe(5);

    await org.run((tx) => expectValidLedgers(tx));
  });
});
