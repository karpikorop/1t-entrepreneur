import { sql } from "drizzle-orm";
import type { Tx } from "@/db";
import { cashMovements, documents, organizationSettings } from "@/db/schema";
import { PostingError, type CashShortage } from "./errors";
import { pointValue, type Point } from "./points";

/** Cash accounts whose money goes below zero at any moment from `start` on, with their lowest balance. */
export async function findNegativeCash(tx: Tx, cashAccountIds: string[], start: Point): Promise<CashShortage[]> {
  if (!cashAccountIds.length) {
    return [];
  }

  const rows = await tx.execute<{ cash_account_id: string; balance: string }>(sql`
    with per_document as (
      select cm.cash_account_id, d.date, d.seq, sum(cm.amount) as amount
      from ${cashMovements} cm
      join ${documents} d on d.id = cm.document_id
      where cm.cash_account_id in ${cashAccountIds}
      group by cm.cash_account_id, d.date, d.seq
    ),

    running as (
      select *, sum(amount) over (partition by cash_account_id order by date, seq) as balance
      from per_document
    )

    select cash_account_id, min(balance)::text as balance
    from running
    where (date, seq) >= ${pointValue(start)} and balance < 0
    group by cash_account_id`);

  return rows.map((row) => ({ cashAccountId: row.cash_account_id, amount: row.balance }));
}

/** Fails when a given cash account goes below zero, unless the organization allows negative cash. */
export async function assertCashNotNegative(tx: Tx, cashAccountIds: string[], start: Point): Promise<void> {
  if (!cashAccountIds.length) {
    return;
  }

  const [settings] = await tx
    .select({ allowed: organizationSettings.allowNegativeCashAccounts })
    .from(organizationSettings);

  if (settings?.allowed) {
    return;
  }

  const shortages = await findNegativeCash(tx, cashAccountIds, start);
  if (!shortages.length) {
    return;
  }

  throw new PostingError("NEGATIVE_CASH", { cashShortages: shortages });
}
