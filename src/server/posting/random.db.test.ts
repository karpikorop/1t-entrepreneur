import { eq, sql, TransactionRollbackError } from "drizzle-orm";
import { expect, it } from "vitest";
import type { Tx } from "@/db";
import {
  batchMovements,
  cashMovements,
  debtMovements,
  documentLines,
  documents,
  documentTypes,
  stockMovements,
  type DocumentType,
} from "@/db/schema";
import { Decimal, toDecimal, toQuantity } from "@/lib/money";
import { saveCashAccount, saveCounterparty, saveProduct } from "@/server/catalogs";
import { deleteDocument, type DocumentInput, prepareBasedOn, saveDocument } from "@/server/documents";
import { runLedgerChecks } from "@/server/ledger-checks";
import { getSettings } from "@/server/settings";
import { getDay } from "@/test/ledgers";
import { createTestOrganization, type TestOrganization } from "@/test/organization";
import { createRandom, type Random } from "../../../scripts/seed/random";
import { PostingError } from "./errors";
import { baseDocumentType, lineDocumentTypes, manualCostTypes } from "./movements";
import { replayBatches } from "./replay";
import { postDocument, unpostDocument } from "./service";

const seeds = Array.from({ length: 24 }, (_, index) => index + 1);
const stepCount = 80;

type LineInput = NonNullable<DocumentInput["lines"]>[number];

interface Catalog {
  productIds: string[];
  warehouseIds: string[];
  cashAccountIds: string[];
  customerIds: string[];
  supplierIds: string[];
}

/** A document that is not deleted, with the input that saved it last. */
interface SavedDocument {
  id: string;
  posted: boolean;
  input: DocumentInput;
}

interface World {
  random: Random;
  catalog: Catalog;
  saved: Map<string, SavedDocument>;
  /** Short names of ids, to print the steps. */
  names: Map<string, string>;
}

interface Step {
  action: "create" | "post" | "edit" | "move" | "unpost" | "delete";
  document?: SavedDocument;
  input?: DocumentInput;
  post?: boolean;
}

/** Goods documents come more often than others, so batches get long histories. */
const typeWeights: Record<DocumentType, number> = {
  purchase: 6,
  sale: 7,
  customer_return: 6,
  supplier_return: 3,
  customer_payment: 6,
  supplier_payment: 5,
  customer_refund: 3,
  supplier_refund: 3,
  transfer: 3,
  cash_adjustment: 2,
  write_off: 2,
  surplus: 1,
  opening_stock: 1,
  opening_debt: 1,
};

const typesWithoutCounterparty: readonly DocumentType[] = [
  "transfer",
  "write_off",
  "surplus",
  "opening_stock",
  "cash_adjustment",
];

const incomingTypes: readonly DocumentType[] = ["purchase", "surplus", "opening_stock"];
const outgoingTypes: readonly DocumentType[] = ["sale", "write_off", "transfer"];
const customerTypes: readonly DocumentType[] = ["sale", "customer_return", "customer_payment", "customer_refund"];

function pickWeighted<T extends string>(random: Random, weights: Record<T, number>): T {
  const items = (Object.keys(weights) as T[]).flatMap((item) => Array<T>(weights[item]).fill(item));
  return random.pick(items);
}

async function createCatalog(org: TestOrganization): Promise<Catalog> {
  return org.run(async (tx) => {
    const settings = await getSettings(tx);
    const bothId = await saveCounterparty(tx, { name: "Партнер" });

    return {
      productIds: [org.productId, org.secondProductId, await saveProduct(tx, { name: "Стрічка", unitId: org.unitId })],
      warehouseIds: [org.warehouseId, org.secondWarehouseId],
      cashAccountIds: [
        org.cashAccountId,
        await saveCashAccount(tx, { name: "Банк", currencyId: settings?.baseCurrencyId ?? "" }),
      ],
      customerIds: [org.customerId, bothId],
      supplierIds: [org.supplierId, bothId],
    };
  });
}

function nameCatalog(catalog: Catalog): Map<string, string> {
  return new Map(
    Object.entries(catalog).flatMap(([group, ids]: [string, string[]]) =>
      ids.map((id, index): [string, string] => [id, `${group.replace("Ids", "")}${index + 1}`]),
    ),
  );
}

const buildFraction = (random: Random, digits: number) => String(random.int(1, 10 ** digits - 1)).padStart(digits, "0");

/** Whole, with 3 decimals as stored, or with more decimals than the column keeps. A few round to zero. */
function buildQuantity(random: Random, type: DocumentType): string {
  const whole = random.int(1, incomingTypes.includes(type) ? 10 : 6);
  if (random.chance(0.02)) {
    return "0.0004";
  }
  return random.pick([`${whole}`, `${whole}.${buildFraction(random, 3)}`, `${whole}.${buildFraction(random, 5)}`]);
}

function buildPrice(random: Random): string {
  const whole = random.int(0, 30);
  return random.pick([
    `${whole}`,
    `${whole}.${buildFraction(random, 2)}`,
    `${whole}.${buildFraction(random, 4)}`,
    `${whole}.${buildFraction(random, 6)}`,
    `0.00${buildFraction(random, 2)}`,
  ]);
}

/** Dates repeat often, so many documents have the same moment and only `seq` orders them. */
function buildDate(random: Random, after?: Date | null): Date {
  if (after && random.chance(0.85)) {
    return new Date(after.getTime() + random.int(0, 12) * 6 * 3_600_000);
  }
  return getDay(random.int(1, 28), random.pick([6, 12, 18]));
}

/** A sale may have price 0: this is how broken or missing goods leave the stock. */
function buildLines({ random }: World, type: DocumentType, productIds: string[]): LineInput[] {
  const isFree = type === "sale" && random.chance(0.2);

  return Array.from({ length: random.int(1, 3) }, () => ({
    productId: random.pick(productIds),
    quantity: buildQuantity(random, type),
    ...(manualCostTypes.includes(type)
      ? { unitCost: buildPrice(random) }
      : { price: isFree ? "0" : buildPrice(random) }),
  }));
}

/** Some lines of the base invoice, in full or in part. */
function buildReturnLines(random: Random, base: DocumentInput): LineInput[] {
  const lines = base.lines ?? [];

  return random.sample(lines, random.int(1, lines.length)).map((line) => {
    const part = toDecimal(line.quantity).times(random.pick(["1", "0.5", "0.333", "0.1"]));
    return { ...line, quantity: toQuantity(Decimal.max(part, "0.001")) };
  });
}

const isFreeSale = ({ type, lines = [] }: DocumentInput) =>
  type === "sale" && lines.every((line) => toDecimal(line.price ?? "0").isZero());

const findPosted = ({ saved }: World, type: DocumentType | undefined) =>
  [...saved.values()].filter((document) => document.posted && document.input.type === type);

/** A posted document that brought goods. Without it, most sales would fail because the stock is empty. */
function pickSupply(world: World, type: DocumentType): DocumentInput | null {
  if (!outgoingTypes.includes(type) || !world.random.chance(0.85)) {
    return null;
  }

  const supplies = incomingTypes.flatMap((incomingType) => findPosted(world, incomingType));
  return supplies.length > 0 ? world.random.pick(supplies).input : null;
}

/** Returns `null` when the type needs a base invoice and there is none. */
async function buildInput(tx: Tx, world: World, type: DocumentType): Promise<DocumentInput | null> {
  const { random, catalog } = world;
  const hasLines = lineDocumentTypes.includes(type);
  const needsBase = type === "customer_return" || type === "supplier_return";

  const bases = findPosted(world, baseDocumentType[type]);
  const base = bases.length > 0 && (needsBase || random.chance(0.8)) ? random.pick(bases) : null;
  if (needsBase && !base) {
    return null;
  }

  const counterpartyIds = customerTypes.includes(type) ? catalog.customerIds : catalog.supplierIds;
  const counterpartyId = base && random.chance(0.97) ? base.input.counterpartyId : random.pick(counterpartyIds);
  const source = base?.input ?? pickSupply(world, type);
  const date = buildDate(random, source?.date as Date | null | undefined);

  const input: DocumentInput = { type, date, baseDocumentId: base?.id };

  if (hasLines) {
    const warehouseId = source?.warehouseId ?? random.pick(catalog.warehouseIds);
    const productIds = source?.lines?.map((line) => line.productId) ?? catalog.productIds;

    input.warehouseId = warehouseId;
    input.targetWarehouseId =
      type === "transfer" ? random.pick(catalog.warehouseIds.filter((id) => id !== warehouseId)) : null;
    input.lines = needsBase && base ? buildReturnLines(random, base.input) : buildLines(world, type, productIds);
  } else {
    const isSigned = type === "cash_adjustment" || type === "opening_debt";
    input.cashAccountId = type === "opening_debt" ? null : random.pick(catalog.cashAccountIds);
    input.total = `${isSigned && random.chance(0.3) ? "-" : ""}${random.int(0, 300)}.${buildFraction(random, 3)}`;
  }

  if (!typesWithoutCounterparty.includes(type)) {
    input.counterpartyId = counterpartyId;
  }

  if (base && random.chance(0.5)) {
    return { ...input, ...(await prepareBasedOn(tx, base.id, type)), date, counterpartyId };
  }
  return input;
}

/** Changes one line or the total, or fills the whole document again. */
async function buildEdit(tx: Tx, world: World, { input }: SavedDocument): Promise<DocumentInput> {
  const { random } = world;
  const lines = input.lines ?? [];

  if (lines.length === 0 || random.chance(0.4)) {
    const rebuilt = await buildInput(tx, world, input.type);
    return rebuilt && random.chance(0.5) ? { ...rebuilt, date: input.date } : (rebuilt ?? input);
  }

  const index = random.int(0, lines.length - 1);
  const isRemoved = lines.length > 1 && random.chance(0.3);
  const changed = { ...lines[index], quantity: buildQuantity(random, input.type) };
  return { ...input, lines: lines.toSpliced(index, 1, ...(isRemoved ? [] : [changed])) };
}

async function buildStep(tx: Tx, world: World): Promise<Step> {
  const { random, saved } = world;
  const action = pickWeighted(random, { create: 10, post: 3, edit: 5, move: 5, unpost: 2, delete: 1 });

  const allowed = [...saved.values()].filter((document) => action !== "unpost" || document.posted);
  const drafts = allowed.filter((document) => !document.posted);
  const document = random.pick(action === "post" && drafts.length > 0 && random.chance(0.8) ? drafts : allowed);

  if (action === "create" || !document) {
    const input = await buildInput(tx, world, pickWeighted(random, typeWeights));
    return input ? { action: "create", input, post: random.chance(0.85) } : buildStep(tx, world);
  }

  switch (action) {
    case "edit":
      return { action, document, input: await buildEdit(tx, world, document) };
    case "move": {
      const isEmpty = !document.posted && random.chance(0.1);
      return { action, document, input: { ...document.input, date: isEmpty ? null : buildDate(random) } };
    }
    default:
      return { action, document };
  }
}

/** Runs the step in its own transaction and remembers the result only when it succeeds. */
async function runStep(org: TestOrganization, world: World, { action, document, input, post }: Step): Promise<void> {
  if (input) {
    const { id } = await org.run((tx) => saveDocument(tx, input, { documentId: document?.id, post }));
    world.saved.set(id, { id, input, posted: post ?? document?.posted ?? false });
    world.names.set(id, world.names.get(id) ?? `document${world.names.size}`);
    return;
  }

  if (!document) {
    throw new Error(`The step "${action}" needs a document`);
  }

  switch (action) {
    case "post":
      await org.run((tx) => postDocument(tx, document.id));
      document.posted = true;
      break;
    case "unpost":
      await org.run((tx) => unpostDocument(tx, document.id));
      document.posted = false;
      break;
    case "delete":
      await org.run((tx) => deleteDocument(tx, document.id));
      world.saved.delete(document.id);
      break;
  }
}

/** Quantity, cost and revenue of each document line in each batch. */
async function readBatchTotals(tx: Tx) {
  return tx
    .select({
      type: documents.type,
      lineId: batchMovements.documentLineId,
      batchLineId: batchMovements.batchLineId,
      quantity: sql<string>`sum(${batchMovements.quantity})::text`,
      cost: sql<string>`sum(${batchMovements.cost})::text`,
      revenue: sql<string>`sum(${batchMovements.revenue})::text`,
    })
    .from(batchMovements)
    .innerJoin(documents, eq(documents.id, batchMovements.documentId))
    .groupBy(documents.type, batchMovements.documentLineId, batchMovements.batchLineId)
    .orderBy(batchMovements.documentLineId, batchMovements.batchLineId);
}

/** Batch totals after a replay of all goods from the first document. The transaction is rolled back. */
async function replayFromZero(org: TestOrganization, productIds: string[]) {
  let totals: Awaited<ReturnType<typeof readBatchTotals>> = [];

  await org
    .run(async (tx) => {
      await tx.delete(batchMovements);
      await replayBatches(tx, productIds, { date: new Date(0), seq: 0 });
      totals = await readBatchTotals(tx);
      tx.rollback();
    })
    .catch((error: unknown) => {
      if (!(error instanceof TransactionRollbackError)) {
        throw error;
      }
    });
  return totals;
}

/** Rules that `runLedgerChecks` does not have. Each query returns the rows that break its rule. */
const lineRules = {
  "Stock movements repeat the lines of posted documents": sql`
    with expected as (
      select l.id, l.product_id, d.warehouse_id, d.date,
        case when d.type in ('sale', 'supplier_return', 'write_off', 'transfer') then -l.quantity else l.quantity end
      from ${documentLines} l join ${documents} d on d.id = l.document_id where d.status = 'posted'
      union all
      select l.id, l.product_id, d.target_warehouse_id, d.date, l.quantity
      from ${documentLines} l join ${documents} d on d.id = l.document_id
      where d.status = 'posted' and d.type = 'transfer'
    ), actual as (
      select document_line_id, product_id, warehouse_id, date, quantity from ${stockMovements}
    )
    (select * from expected except all select * from actual)
    union all
    (select * from actual except all select * from expected)`,
  "The total of a document is the sum of its lines": sql`
    select d.id, d.type, d.total, sum(l.amount) as amount
    from ${documents} d join ${documentLines} l on l.document_id = d.id
    group by d.id
    having d.total <> sum(l.amount)`,
  "Debt and cash movements have the date of their document, and debt belongs to the right invoice": sql`
    select d.id, d.type
    from ${documents} d join ${debtMovements} dm on dm.document_id = d.id
    where dm.date <> d.date or dm.debt_document_id is distinct from
      case when d.type in ('sale', 'purchase', 'opening_debt') then d.id else d.base_document_id end
    union all
    select d.id, d.type
    from ${documents} d join ${cashMovements} cm on cm.document_id = d.id
    where cm.date <> d.date`,
  "Batch movements have the quantity and the amount of their line": sql`
    select d.type, l.id, l.quantity, l.amount, sum(bm.quantity) as batch_quantity, sum(bm.cost) as cost,
      sum(bm.revenue) as revenue
    from ${documentLines} l
    join ${documents} d on d.id = l.document_id
    left join ${batchMovements} bm on bm.document_line_id = l.id and bm.date = d.date
    where d.status = 'posted' and d.type <> 'transfer'
    group by d.type, l.id
    having coalesce(abs(sum(bm.quantity)), 0) <> l.quantity
      or l.amount <> round(l.quantity * l.price, 2)
      or (d.type in ('purchase', 'surplus', 'opening_stock') and sum(bm.cost) <> l.amount)
      or sum(bm.revenue) <> case d.type when 'sale' then l.amount when 'customer_return' then -l.amount else 0 end`,
  "No batch goes below zero at any moment": sql`
    with running as (
      select bm.batch_line_id, d.type,
        sum(bm.quantity) over (partition by bm.batch_line_id order by d.date, d.seq) as quantity,
        sum(bm.cost) over (partition by bm.batch_line_id order by d.date, d.seq) as cost
      from ${batchMovements} bm join ${documents} d on d.id = bm.document_id
    )
    select * from running where quantity < 0 or cost < 0`,
  "A return uses only the batches of its base document, and not more than it had": sql`
    select base.id, bm.batch_line_id, sum(bm.quantity) as quantity, sum(bm.cost) as cost
    from ${documents} base
    join ${documents} d on d.id = base.id or (d.base_document_id = base.id and d.status = 'posted')
    join ${batchMovements} bm on bm.document_id = d.id
    where base.type in ('sale', 'purchase')
    group by base.id, base.type, bm.batch_line_id
    having sum(bm.quantity) * case base.type when 'sale' then -1 else 1 end < 0`,
  "A posted document has a posted, earlier base with the same counterparty": sql`
    select d.id, d.type
    from ${documents} d
    join ${documents} base on base.id = d.base_document_id
    where d.status = 'posted' and not (
      base.status = 'posted' and base.counterparty_id = d.counterparty_id and (base.date, base.seq) < (d.date, d.seq))`,
  "A sale or write-off leaves nothing in the batches older than the one it took from": sql`
    with batches as (
      select l.id, l.product_id, d.date, d.seq, l.line_no
      from ${documentLines} l join ${documents} d on d.id = l.document_id
      where d.status = 'posted' and d.type in ('purchase', 'surplus', 'opening_stock')
    )
    select d.id, taken.id as taken_batch, older.id as older_batch
    from ${batchMovements} bm
    join ${documents} d on d.id = bm.document_id
    join batches taken on taken.id = bm.batch_line_id
    join batches older on older.product_id = taken.product_id
      and (older.date, older.seq, older.line_no) < (taken.date, taken.seq, taken.line_no)
    where d.type in ('sale', 'write_off') and 0 < (
      select sum(movement.quantity)
      from ${batchMovements} movement join ${documents} moved on moved.id = movement.document_id
      where movement.batch_line_id = older.id and (moved.date, moved.seq) <= (d.date, d.seq))`,
};

async function expectRightLedgers(org: TestOrganization, catalog: Catalog): Promise<void> {
  const totals = await org.run(async (tx) => {
    const failed = (await runLedgerChecks(tx)).filter((check) => check.rows.length > 0);

    for (const [name, query] of Object.entries(lineRules)) {
      const rows = await tx.execute(query);
      if (rows.length > 0) {
        failed.push({ name, rows: [...rows] });
      }
    }
    expect(failed).toEqual([]);
    return readBatchTotals(tx);
  });

  expect(totals, "Batches must match a replay from zero").toEqual(await replayFromZero(org, catalog.productIds));
}

function describeStep({ action, document, input, post }: Step, result: string): string {
  return JSON.stringify({ action, document: document?.id, post, input, result });
}

/** Runs random actions one by one and checks the ledgers after each. Returns the kinds of documents it posted. */
async function runSequence(seed: number): Promise<Set<string>> {
  const org = await createTestOrganization();
  const catalog = await createCatalog(org);
  const world: World = { random: createRandom(seed), catalog, saved: new Map(), names: nameCatalog(catalog) };
  const steps: string[] = [];
  const postedKinds = new Set<string>();

  try {
    for (let index = 0; index < stepCount; index++) {
      const step = await org.run((tx) => buildStep(tx, world));
      steps.push(describeStep(step, "failed"));

      try {
        await runStep(org, world, step);
        steps[index] = describeStep(step, "done");
      } catch (error) {
        if (!(error instanceof PostingError)) {
          throw error;
        }
        steps[index] = describeStep(step, error.code);
      }

      await expectRightLedgers(org, catalog);
      for (const { posted, input } of world.saved.values()) {
        if (posted) {
          postedKinds.add(isFreeSale(input) ? "free sale" : input.type);
        }
      }
    }
  } catch (error) {
    const text = [...world.names].reduce((log, [id, name]) => log.replaceAll(id, name), steps.join("\n"));
    throw new Error(`Seed ${seed} failed on step ${steps.length}:\n${text}`, { cause: error });
  }
  return postedKinds;
}

it("keeps the ledgers right after any sequence of document changes", async () => {
  const postedKinds = await Promise.all(seeds.map(runSequence));

  const missedKinds = [...documentTypes, "free sale"].filter((kind) => !postedKinds.some((kinds) => kinds.has(kind)));
  expect(missedKinds).toEqual([]);
});
