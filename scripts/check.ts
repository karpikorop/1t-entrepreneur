import { count, sql } from "drizzle-orm";
import { db, withOrganization, type Tx } from "@/db";
import { batchMovements, documents, products } from "@/db/schema";
import { runLedgerChecks } from "@/server/ledger-checks";
import { findOrganizationId, readArgs, runScript } from "./lib";

function report(passed: boolean, name: string, rows: Record<string, unknown>[] = []): void {
  console.log(`${passed ? "ok  " : "FAIL"} ${name}`);
  for (const row of rows.slice(0, 5)) {
    console.log(`     ${JSON.stringify(row)}`);
  }
}

/** Outside `withOrganization()` the business tables must show no rows. */
async function checkIsolation(): Promise<boolean> {
  const [{ value: visible }] = await db.select({ value: count() }).from(products);
  const passed = visible === 0;
  report(passed, `Without an organization, products show 0 rows (shows ${visible})`);
  return passed;
}

async function printProfit(tx: Tx): Promise<void> {
  const [profit] = await tx.execute<{ revenue: string; cost: string }>(sql`
    select coalesce(sum(bm.revenue), 0) as revenue, coalesce(-sum(bm.cost), 0) as cost
    from ${batchMovements} bm
    join ${documents} d on d.id = bm.document_id
    where d.type in ('sale', 'customer_return', 'write_off')`);

  console.log(`\nRevenue ${profit.revenue}, cost ${profit.cost}`);
}

runScript(async () => {
  const args = readArgs();
  const organizationId = await findOrganizationId(args.org);

  let failed = (await checkIsolation()) ? 0 : 1;

  await withOrganization(organizationId, async (tx) => {
    for (const result of await runLedgerChecks(tx)) {
      if (result.rows.length > 0) {
        failed++;
      }
      report(result.rows.length === 0, result.name, result.rows);
    }

    await printProfit(tx);
  });

  if (failed > 0) throw new Error(`${failed} check(s) failed`);
});
