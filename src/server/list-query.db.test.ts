import { describe, expect, it } from "vitest";
import { priceAccessor } from "@/lib/product-list";
import type { RowsRequest } from "@/lib/table-query";
import {
  listCatalog,
  listProducts,
  savePriceCategory,
  saveProduct,
  saveUnit,
  setProductPrice,
  updateProduct,
} from "@/server/catalogs";
import { getSettings } from "@/server/settings";
import { createTestOrganization } from "@/test/organization";

const date = "2026-01-01";

const allRows: RowsRequest = { startRow: 0, endRow: 100, sortModel: [], filterModel: {} };

describe("lists that the server filters and sorts", () => {
  it("filters, sorts and cuts the rows by the request of the table", async () => {
    const org = await createTestOrganization();

    await org.run(async (tx) => {
      const { baseCurrencyId } = await getSettings(tx);
      const priceCategoryId = await savePriceCategory(tx, { name: "Роздрібна", currencyId: baseCurrencyId });
      const price = priceAccessor(priceCategoryId);
      const boxId = await saveUnit(tx, { name: "уп" });

      const goods = [
        { name: "Клей", price: "10.5", unitId: boxId, comment: "знижка 100%" },
        { name: "Цвяхи", price: "9.99", unitId: boxId, comment: "знижка 100 грн" },
        { name: "Ґрунтовка", price: "200", unitId: org.unitId },
      ];
      for (const { price: amount, ...product } of goods) {
        const productId = await saveProduct(tx, product);
        await setProductPrice(tx, { productId, priceCategoryId, validFrom: date, price: amount });
      }

      const findNames = async (request: Partial<RowsRequest>) => {
        const filter = { date, query: null, showArchived: false, request: { ...allRows, ...request } };
        const { rows, total } = await listProducts(tx, filter);
        return { names: rows.map(({ name }) => name), total };
      };

      /** Numbers are compared as numbers, and rows without a price go last in both directions. */
      const byPrice = await findNames({ sortModel: [{ colId: price, sort: "desc" }], endRow: 3 });
      expect(byPrice).toEqual({ names: ["Ґрунтовка", "Клей", "Цвяхи"], total: 5 });

      const secondPart = await findNames({ sortModel: [{ colId: price, sort: "asc" }], startRow: 2, endRow: 3 });
      expect(secondPart).toEqual({ names: ["Ґрунтовка"], total: 5 });

      const inRange = await findNames({ filterModel: { [price]: { type: "inRange", filter: 9.99, filterTo: 10.5 } } });
      expect(inRange.names.toSorted()).toEqual(["Клей", "Цвяхи"]);

      const withoutPrice = await findNames({ filterModel: { [price]: { type: "blank" } } });
      expect(withoutPrice.names.toSorted()).toEqual(["Валик малярний", "Фарба біла"]);

      /** "%" in the text of the user is a usual character. */
      const byText = await findNames({ filterModel: { comment: { type: "contains", filter: "100%" } } });
      expect(byText.names).toEqual(["Клей"]);

      const byUnits = await findNames({
        filterModel: { unitId: { operator: "OR", conditions: [{ type: boxId }, { type: org.unitId }] } },
      });
      expect(byUnits.total).toBe(5);

      const byUnitAndPrice = await findNames({
        filterModel: { unitId: { type: boxId }, [price]: { type: "greaterThanOrEqual", filter: 10 } },
      });
      expect(byUnitAndPrice.names).toEqual(["Клей"]);

      await updateProduct(tx, org.productId, { archived: true });
      const archivedOnly = await listProducts(tx, {
        date,
        query: null,
        showArchived: true,
        request: { ...allRows, filterModel: { archived: { type: "yes" } } },
      });
      expect(archivedOnly.rows.map(({ name }) => name)).toEqual(["Фарба біла"]);

      const defaultUnits = await listCatalog(tx, "units", {
        query: null,
        showArchived: false,
        request: { ...allRows, filterModel: { isDefault: { type: "yes" } } },
      });
      expect(defaultUnits.rows.map(({ values }) => values.name)).toEqual(["шт"]);
    });
  });
});
