import { count } from "drizzle-orm";
import { withOrganization, type Tx } from "@/db";
import {
  batchMovements,
  cashAccounts,
  cashMovements,
  counterparties,
  currencies,
  debtMovements,
  documentLines,
  documents,
  employees,
  organizationSettings,
  priceCategories,
  productPrices,
  products,
  stockMovements,
  units,
  warehouses,
} from "@/db/schema";
import { findOrganizationId, readArgs, runScript } from "./lib";
import { createCatalog } from "./seed/catalog";
import { DocumentSeeder } from "./seed/documents";

/** Business tables in an order that deletes rows before the rows they reference. */
const tablesToReset = [
  batchMovements,
  stockMovements,
  debtMovements,
  cashMovements,
  documentLines,
  documents,
  organizationSettings,
  productPrices,
  products,
  counterparties,
  priceCategories,
  cashAccounts,
  employees,
  warehouses,
  units,
  currencies,
];

async function hasData(tx: Tx): Promise<boolean> {
  const [{ value: documentCount }] = await tx.select({ value: count() }).from(documents);
  const [{ value: settingsCount }] = await tx.select({ value: count() }).from(organizationSettings);
  return documentCount > 0 || settingsCount > 0;
}

/** Deletes all business data of the organization in the current transaction. */
async function resetOrganization(tx: Tx): Promise<void> {
  for (const table of tablesToReset) {
    await tx.delete(table);
  }
}

runScript(async () => {
  const args = readArgs();
  const organizationId = await findOrganizationId(args.org);

  const created = await withOrganization(organizationId, async (tx) => {
    if (await hasData(tx)) {
      if (!args.reset) throw new Error(`"${args.org}" already has data. Run with --reset to delete it first.`);
      await resetOrganization(tx);
    }

    const seeder = new DocumentSeeder(tx, await createCatalog(tx));
    await seeder.run();
    return seeder.created;
  });

  console.log(`Seeded "${args.org}":`);
  for (const [type, value] of Object.entries(created)) {
    console.log(`  ${type}: ${value}`);
  }
});
