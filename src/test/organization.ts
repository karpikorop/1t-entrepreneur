import { randomUUID } from "node:crypto";
import { db, type Tx, withOrganization } from "@/db";
import { organization } from "@/db/schema";
import {
  saveCashAccount,
  saveCounterparty,
  saveCurrency,
  saveProduct,
  saveUnit,
  saveWarehouse,
} from "@/server/catalogs";
import { saveSettings } from "@/server/settings";

export interface TestOrganization {
  id: string;
  unitId: string;
  warehouseId: string;
  secondWarehouseId: string;
  cashAccountId: string;
  productId: string;
  secondProductId: string;
  customerId: string;
  supplierId: string;
  run: <T>(fn: (tx: Tx) => Promise<T>) => Promise<T>;
}

/** Adds an organization without any business data. Each test makes its own, so tests never share rows. */
export async function insertOrganization(): Promise<string> {
  const id = randomUUID();
  await db.insert(organization).values({ id, name: `Test ${id}`, slug: id, createdAt: new Date() });
  return id;
}

/** An organization with settings and a small catalog: two warehouses, two products, a customer and a supplier. */
export async function createTestOrganization(): Promise<TestOrganization> {
  const id = await insertOrganization();

  const catalog = await withOrganization(id, async (tx) => {
    const currencyId = await saveCurrency(tx, { code: "USD", name: "Долар США", shortName: "дол." });
    await saveSettings(tx, { baseCurrencyId: currencyId, timeZone: "Europe/Kyiv" });

    const unitId = await saveUnit(tx, { name: "шт", isDefault: true });

    return {
      unitId,
      warehouseId: await saveWarehouse(tx, { name: "Основний склад" }),
      secondWarehouseId: await saveWarehouse(tx, { name: "Магазин" }),
      cashAccountId: await saveCashAccount(tx, { name: "Каса", currencyId }),
      productId: await saveProduct(tx, { name: "Фарба біла", unitId }),
      secondProductId: await saveProduct(tx, { name: "Валик малярний", unitId }),
      customerId: await saveCounterparty(tx, { name: "Покупець", isSupplier: false }),
      supplierId: await saveCounterparty(tx, { name: "Постачальник", isCustomer: false }),
    };
  });

  return { id, ...catalog, run: <T>(fn: (tx: Tx) => Promise<T>) => withOrganization(id, fn) };
}
