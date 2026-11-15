import { count, sql } from "drizzle-orm";
import { db, withOrganization, type Tx } from "@/db";
import {
  batchMovements,
  cashMovements,
  debtMovements,
  documentLines,
  documents,
  organizationSettings,
  products,
  stockMovements,
} from "@/db/schema";
import { findOrganizationId, readArgs, runScript } from "./lib";

interface Check {
  name: string;
  /** Returns rows that break the rule; no rows means the check passed. */
  run: (tx: Tx) => Promise<Record<string, unknown>[]>;
}

const checks: Check[] = [
  {
    name: "Batches of each product add up to its stock on all warehouses",
    run: (tx) =>
      tx.execute(sql`
        with stock as (select product_id, sum(quantity) as quantity from ${stockMovements} group by product_id),
        batches as (select product_id, sum(quantity) as quantity from ${batchMovements} group by product_id)
        select coalesce(stock.product_id, batches.product_id) as product_id, stock.quantity as stock, batches.quantity as batches
        from stock full join batches on batches.product_id = stock.product_id
        where coalesce(stock.quantity, 0) <> coalesce(batches.quantity, 0)`),
  },
  {
    name: "Stock is never negative on any warehouse at any moment",
    run: (tx) =>
      tx.execute(sql`
        with per_document as (
          select sm.product_id, sm.warehouse_id, d.date, d.seq, sum(sm.quantity) as quantity
          from ${stockMovements} sm join ${documents} d on d.id = sm.document_id
          group by sm.product_id, sm.warehouse_id, d.date, d.seq
        ), running as (
          select *, sum(quantity) over (partition by product_id, warehouse_id order by date, seq) as balance
          from per_document
        )
        select product_id, warehouse_id, min(balance) as balance from running where balance < 0
        group by product_id, warehouse_id`),
  },
  {
    name: "No batch has negative goods or cost, and an empty batch has no cost left",
    run: (tx) =>
      tx.execute(sql`
        select batch_line_id, sum(quantity) as quantity, sum(cost) as cost from ${batchMovements}
        group by batch_line_id
        having sum(quantity) < 0 or sum(cost) < 0 or (sum(quantity) = 0 and sum(cost) <> 0)`),
  },
  {
    name: "Each sale and write-off line took exactly its quantity from batches",
    run: (tx) =>
      tx.execute(sql`
        select l.id as line_id, l.quantity, -coalesce(sum(bm.quantity), 0) as taken
        from ${documentLines} l
        join ${documents} d on d.id = l.document_id
        left join ${batchMovements} bm on bm.document_line_id = l.id
        where d.status = 'posted' and d.type in ('sale', 'write_off', 'supplier_return')
        group by l.id, l.quantity
        having -coalesce(sum(bm.quantity), 0) <> l.quantity`),
  },
  {
    name: "Debt of each counterparty equals invoices minus payments and returns, plus refunds",
    run: (tx) =>
      tx.execute(sql`
        with expected as (
          select counterparty_id, sum(case
            when type in ('sale', 'supplier_return', 'supplier_payment', 'customer_refund', 'opening_debt') then total
            when type in ('purchase', 'customer_return', 'customer_payment', 'supplier_refund') then -total
            else 0 end) as amount
          from ${documents} where status = 'posted' and counterparty_id is not null group by counterparty_id
        ), actual as (
          select counterparty_id, sum(amount) as amount from ${debtMovements} group by counterparty_id
        )
        select coalesce(expected.counterparty_id, actual.counterparty_id) as counterparty_id,
          expected.amount as expected, actual.amount as actual
        from expected full join actual on actual.counterparty_id = expected.counterparty_id
        where coalesce(expected.amount, 0) <> coalesce(actual.amount, 0)`),
  },
  {
    name: "Money in each cash account equals payments and adjustments minus refunds",
    run: (tx) =>
      tx.execute(sql`
        with expected as (
          select cash_account_id, sum(case when type in ('supplier_payment', 'customer_refund') then -total else total end) as amount
          from ${documents} where status = 'posted' and cash_account_id is not null group by cash_account_id
        ), actual as (
          select cash_account_id, sum(amount) as amount from ${cashMovements} group by cash_account_id
        )
        select coalesce(expected.cash_account_id, actual.cash_account_id) as cash_account_id,
          expected.amount as expected, actual.amount as actual
        from expected full join actual on actual.cash_account_id = expected.cash_account_id
        where coalesce(expected.amount, 0) <> coalesce(actual.amount, 0)`),
  },
  {
    name: "Money is never negative in any cash account at any moment, unless the organization allows it",
    run: (tx) =>
      tx.execute(sql`
        with per_document as (
          select cm.cash_account_id, d.date, d.seq, sum(cm.amount) as amount
          from ${cashMovements} cm join ${documents} d on d.id = cm.document_id
          group by cm.cash_account_id, d.date, d.seq
        ), running as (
          select *, sum(amount) over (partition by cash_account_id order by date, seq) as balance
          from per_document
        )
        select cash_account_id, min(balance) as balance from running
        where balance < 0
          and not coalesce((select allow_negative_cash_accounts from ${organizationSettings}), false)
        group by cash_account_id`),
  },
  {
    name: "Only posted documents have movements",
    run: (tx) =>
      tx.execute(sql`
        select d.id, d.status from ${documents} d
        where d.status <> 'posted' and (
          exists (select 1 from ${stockMovements} where document_id = d.id)
          or exists (select 1 from ${batchMovements} where document_id = d.id)
          or exists (select 1 from ${debtMovements} where document_id = d.id)
          or exists (select 1 from ${cashMovements} where document_id = d.id))`),
  },
];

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
    for (const check of checks) {
      const rows = await check.run(tx);
      if (rows.length > 0) failed++;
      report(rows.length === 0, check.name, rows);
    }

    await printProfit(tx);
  });

  if (failed > 0) throw new Error(`${failed} check(s) failed`);
});
