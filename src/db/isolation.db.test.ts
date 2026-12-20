import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { db } from "@/db";
import { documents, products } from "@/db/schema";
import { unpostDocument } from "@/server/posting/service";
import { createPostedDocument, getDay } from "@/test/ledgers";
import { createTestOrganization } from "@/test/organization";

describe("row level security", () => {
  it("keeps the rows of each organization away from the others", async () => {
    const owner = await createTestOrganization();
    const other = await createTestOrganization();

    const purchaseId = await owner.run((tx) =>
      createPostedDocument(tx, {
        type: "purchase",
        date: getDay(1),
        counterpartyId: owner.supplierId,
        warehouseId: owner.warehouseId,
        lines: [{ productId: owner.productId, quantity: "1", price: "1" }],
      }),
    );

    expect(await db.select().from(products)).toEqual([]);

    await other.run(async (tx) => {
      const visibleIds = (await tx.select({ id: products.id }).from(products)).map((row) => row.id);
      expect(visibleIds.sort()).toEqual([other.productId, other.secondProductId].sort());
      expect(await tx.select().from(documents)).toEqual([]);

      const changed = await tx
        .update(products)
        .set({ name: "Змінено" })
        .where(eq(products.id, owner.productId))
        .returning({ id: products.id });
      expect(changed).toEqual([]);
    });

    await expect(other.run((tx) => unpostDocument(tx, purchaseId))).rejects.toMatchObject({ code: "NOT_FOUND" });

    await expect(
      other.run((tx) =>
        tx.insert(products).values({ organizationId: owner.id, name: "Чужий товар", unitId: owner.unitId }),
      ),
    ).rejects.toThrow();

    await expect(
      other.run((tx) =>
        createPostedDocument(tx, {
          type: "purchase",
          date: getDay(1),
          counterpartyId: other.supplierId,
          warehouseId: other.warehouseId,
          lines: [{ productId: owner.productId, quantity: "1", price: "1" }],
        }),
      ),
    ).rejects.toThrow();

    await owner.run(async (tx) => {
      const [product] = await tx.select({ name: products.name }).from(products).where(eq(products.id, owner.productId));
      const [purchase] = await tx
        .select({ status: documents.status })
        .from(documents)
        .where(eq(documents.id, purchaseId));

      expect(product.name).toBe("Фарба біла");
      expect(purchase.status).toBe("posted");
    });
  });
});
