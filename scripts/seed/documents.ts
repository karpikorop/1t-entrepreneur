import type { Tx } from "@/db";
import type { DocumentType } from "@/db/schema";
import { kyivDate } from "@/lib/dates";
import { Decimal, roundMoney, toDecimal, toMoney, toPrice } from "@/lib/money";
import { pricesOnDate } from "@/server/catalogs";
import { prepareBasedOn, saveDocument, unpaidAmount, type DocumentInput } from "@/server/documents";
import { SEED_DAYS, at, isLastDayOfMonth } from "./calendar";
import type { Catalog } from "./catalog";
import { random } from "./random";

type SeedLine = NonNullable<DocumentInput["lines"]>[number];

const stockSign: Partial<Record<DocumentType, 1 | -1>> = {
  purchase: 1,
  customer_return: 1,
  surplus: 1,
  opening_stock: 1,
  sale: -1,
  supplier_return: -1,
  write_off: -1,
};

/** Stock the seed expects, so it never sells more than there is. */
class StockTracker {
  private readonly stock = new Map<string, Decimal>();

  get(productId: string, warehouseId: string): Decimal {
    return this.stock.get(this.key(productId, warehouseId)) ?? new Decimal(0);
  }

  change(productId: string, warehouseId: string, quantity: Decimal.Value): void {
    this.stock.set(this.key(productId, warehouseId), this.get(productId, warehouseId).plus(quantity));
  }

  /** Products with at least one unit on the warehouse. */
  available(productIds: string[], warehouseId: string): string[] {
    return productIds.filter((productId) => this.get(productId, warehouseId).gte(1));
  }

  /** Follows a posted document, the same way posting changes stock. */
  apply(input: DocumentInput): void {
    const lines = input.lines ?? [];

    if (input.type === "transfer" && input.warehouseId && input.targetWarehouseId) {
      for (const line of lines) {
        this.change(line.productId, input.warehouseId, toDecimal(line.quantity).neg());
        this.change(line.productId, input.targetWarehouseId, line.quantity);
      }
      return;
    }

    const sign = stockSign[input.type];
    if (!sign || !input.warehouseId) return;

    for (const line of lines) {
      this.change(line.productId, input.warehouseId, toDecimal(line.quantity).times(sign));
    }
  }

  private key(productId: string, warehouseId: string): string {
    return `${productId}:${warehouseId}`;
  }
}

/**
 * Creates three months of documents, day by day, and posts them with the real posting code.
 * Every scenario from the audit happens at least once.
 */
export class DocumentSeeder {
  /** Number of created documents by type. */
  readonly created: Record<string, number> = {};

  private readonly stock = new StockTracker();
  private readonly mainWarehouse: string;
  private readonly secondWarehouse: string;
  private readonly shop: string;

  /** Payments planned for later days. */
  private readonly pending: { day: number; run: () => Promise<void> }[] = [];
  private readonly sales: { id: string; day: number; counterpartyId: string }[] = [];
  private readonly purchases: { id: string; day: number; warehouseId: string }[] = [];

  constructor(
    private readonly tx: Tx,
    private readonly catalog: Catalog,
  ) {
    [this.mainWarehouse, this.secondWarehouse, this.shop] = catalog.warehouses;
  }

  async run(): Promise<void> {
    await this.openingBalances();

    for (let day = 0; day < SEED_DAYS; day++) {
      await this.runPending(day);

      if (day % 3 === 1) await this.purchase(day);
      await this.salesOfDay(day);

      if (day === 20 || day === 45) await this.transfer(day);
      if (day === 35) await this.customerReturn(day);
      if (day === 40) await this.supplierReturn(day);
      if (day === 50) await this.writeOff(day);
      if (day === 52) await this.surplus(day);
      if (isLastDayOfMonth(day)) await this.monthExpenses(day);
    }

    await this.reserves();
    await this.backDatedPurchase();
  }

  private async save(input: DocumentInput, post = true): Promise<string> {
    const document = await saveDocument(this.tx, input, { post });

    const key = post ? input.type : `${input.type} (draft)`;
    this.created[key] = (this.created[key] ?? 0) + 1;

    if (post) this.stock.apply(input);
    return document.id;
  }

  /** Lines with prices of the category on the date. */
  private async lines(
    productIds: string[],
    priceCategoryId: string,
    date: Date,
    quantity: (productId: string) => number,
    priceFactor = 1,
  ): Promise<SeedLine[]> {
    const prices = await pricesOnDate(this.tx, { priceCategoryId, date: kyivDate(date), productIds });

    return productIds.map((productId) => ({
      productId,
      quantity: String(quantity(productId)),
      price: toPrice(toDecimal(prices.get(productId) ?? "1").times(priceFactor)),
    }));
  }

  private async runPending(day: number): Promise<void> {
    for (const task of this.pending.filter((item) => item.day === day)) {
      await task.run();
    }
  }

  /** Pays a share of the unpaid part of an invoice, based on that invoice. */
  private async pay(invoiceId: string, date: Date, share: number): Promise<void> {
    const isSale = this.sales.some((sale) => sale.id === invoiceId);
    const input = await prepareBasedOn(this.tx, invoiceId, isSale ? "customer_payment" : "supplier_payment");

    const amount = roundMoney(toDecimal(input.total ?? "0").times(share));
    if (amount.lte(0)) return;

    await this.save({ ...input, date, cashAccountId: this.catalog.cashAccountId, total: toMoney(amount) });
  }

  private async openingBalances(): Promise<void> {
    const { categories, customers, suppliers } = this.catalog;
    const date = at(0, 6);

    const lines = await this.lines(random.sample(this.catalog.products, 15), categories.purchase, date, () =>
      random.int(5, 20),
    );
    await this.save({
      type: "opening_stock",
      date,
      warehouseId: this.mainWarehouse,
      comment: "Залишки на початок",
      lines: lines.map((line) => ({ ...line, unitCost: line.price })),
    });

    await this.save({ type: "opening_debt", date: at(0, 6, 5), counterpartyId: customers[2].id, total: "120.00" });
    await this.save({ type: "opening_debt", date: at(0, 6, 10), counterpartyId: suppliers[1], total: "-300.00" });
  }

  /** A purchase; most of them are paid in full or by half a few days later. */
  private async purchase(day: number): Promise<void> {
    const warehouseId = day % 5 === 0 ? this.secondWarehouse : this.mainWarehouse;
    const date = at(day, 7, random.int(0, 50));

    const lines = await this.lines(
      random.sample(this.catalog.products, random.int(3, 6)),
      this.catalog.categories.purchase,
      date,
      () => random.int(2, 12),
      1 + random.int(-5, 5) / 100,
    );
    const purchaseId = await this.save({
      type: "purchase",
      date,
      counterpartyId: random.pick(this.catalog.suppliers),
      warehouseId,
      externalNumber: `ПН-${String(day + 100)}`,
      lines,
    });
    this.purchases.push({ id: purchaseId, day, warehouseId });

    const roll = random.next();
    if (roll >= 0.9) return;

    const share = roll < 0.7 ? 1 : 0.5;
    const payDay = day + random.int(2, 5);
    this.pending.push({ day: payDay, run: () => this.pay(purchaseId, at(payDay, 15), share) });
  }

  private async salesOfDay(day: number): Promise<void> {
    const count = random.chance(0.3) ? 2 : 1;
    for (let index = 0; index < count; index++) {
      await this.sale(day, index);
    }
  }

  /** A sale from the main warehouse. The default customer pays at once, others later, in part, or never. */
  private async sale(day: number, index: number): Promise<void> {
    const { categories, customers, defaultCustomer } = this.catalog;
    const toDefaultCustomer = random.chance(0.3);
    const customer = toDefaultCustomer ? null : random.pick(customers);
    const counterpartyId = customer?.id ?? defaultCustomer;
    const priceCategoryId = toDefaultCustomer ? categories.retail : categories.wholesale;

    const products = random.sample(this.stock.available(this.catalog.products, this.mainWarehouse), random.int(1, 4));
    if (products.length === 0) return;

    const date = at(day, 9 + index * 3, random.int(0, 50));
    const lines = await this.lines(products, priceCategoryId, date, (productId) =>
      Math.min(random.int(1, 5), this.stock.get(productId, this.mainWarehouse).floor().toNumber()),
    );
    const saleId = await this.save({
      type: "sale",
      date,
      counterpartyId,
      warehouseId: this.mainWarehouse,
      priceCategoryId,
      releasedById: random.pick(this.catalog.employees),
      lines,
    });
    this.sales.push({ id: saleId, day, counterpartyId });

    if (toDefaultCustomer) {
      await this.pay(saleId, new Date(date.getTime() + 5 * 60_000), 1);
      return;
    }

    const isOverdue = customer?.creditDays === 14 && day === 5;
    if (!isOverdue) await this.planCustomerPayment(saleId, counterpartyId, day);
  }

  /** Half of the sales are paid in full later, a quarter by half, some without a base invoice, the rest never. */
  private async planCustomerPayment(saleId: string, counterpartyId: string, day: number): Promise<void> {
    const roll = random.next();
    const payDay = day + random.int(1, 7);
    const date = at(payDay, 14);

    if (roll < 0.5) {
      this.pending.push({ day: payDay, run: () => this.pay(saleId, date, 1) });
      return;
    }
    if (roll < 0.75) {
      this.pending.push({ day: payDay, run: () => this.pay(saleId, date, 0.5) });
      return;
    }
    if (roll >= 0.9) return;

    const amount = toDecimal(await unpaidAmount(this.tx, saleId))
      .div(10)
      .floor()
      .times(10);
    if (amount.lte(0)) return;

    this.pending.push({
      day: payDay,
      run: async () => {
        await this.save({
          type: "customer_payment",
          date: at(payDay, 15),
          counterpartyId,
          cashAccountId: this.catalog.cashAccountId,
          total: toMoney(amount),
          comment: "Оплата без накладної",
        });
      },
    });
  }

  private async transfer(day: number): Promise<void> {
    const products = random.sample(this.stock.available(this.catalog.products, this.mainWarehouse), 3);

    await this.save({
      type: "transfer",
      date: at(day, 16),
      warehouseId: this.mainWarehouse,
      targetWarehouseId: this.shop,
      lines: products.map((productId) => ({ productId, quantity: "1" })),
    });
  }

  /** One unit of an early sale comes back. */
  private async customerReturn(day: number): Promise<void> {
    const sale = this.sales.find((item) => item.day < 30 && item.counterpartyId !== this.catalog.defaultCustomer);
    if (!sale) return;

    const input = await prepareBasedOn(this.tx, sale.id, "customer_return");
    const [line] = input.lines ?? [];
    if (!line) return;

    await this.save({ ...input, date: at(day, 12), comment: "Брак", lines: [{ ...line, quantity: "1" }] });
  }

  /** One unit of the latest purchase goes back to the supplier. Its batch is the least likely to be sold. */
  private async supplierReturn(day: number): Promise<void> {
    const purchase = this.purchases.findLast((item) => item.day < 40 && item.warehouseId === this.mainWarehouse);
    if (!purchase) return;

    const input = await prepareBasedOn(this.tx, purchase.id, "supplier_return");
    const line = (input.lines ?? []).find((item) => this.stock.get(item.productId, this.mainWarehouse).gte(1));
    if (!line) return;

    await this.save({ ...input, date: at(day, 12), lines: [{ ...line, quantity: "1" }] });
  }

  private async writeOff(day: number): Promise<void> {
    const [productId] = this.stock.available(this.catalog.products, this.mainWarehouse);
    if (!productId) return;

    await this.save({
      type: "write_off",
      date: at(day, 17),
      warehouseId: this.mainWarehouse,
      comment: "Пошкоджено при розвантаженні",
      lines: [{ productId, quantity: "1" }],
    });
  }

  private async surplus(day: number): Promise<void> {
    const date = at(day, 17);
    const [line] = await this.lines([this.catalog.products[0]], this.catalog.categories.purchase, date, () => 2);

    await this.save({
      type: "surplus",
      date,
      warehouseId: this.mainWarehouse,
      comment: "Знайдено при перерахунку",
      lines: [{ ...line, unitCost: line.price }],
    });
  }

  private async monthExpenses(day: number): Promise<void> {
    await this.save({
      type: "cash_adjustment",
      date: at(day, 18),
      cashAccountId: this.catalog.cashAccountId,
      total: toMoney(String(-random.int(300, 600))),
      comment: "Зарплата і витрати за місяць",
    });
  }

  /** Two draft sales on the last day: goods reserved for customers. */
  private async reserves(): Promise<void> {
    const date = at(SEED_DAYS - 1, 17);

    for (const customer of this.catalog.customers.slice(3, 5)) {
      const products = random.sample(this.stock.available(this.catalog.products, this.mainWarehouse), 2);
      const lines = await this.lines(products, this.catalog.categories.wholesale, date, () => 1);

      await this.save(
        {
          type: "sale",
          date,
          counterpartyId: customer.id,
          warehouseId: this.mainWarehouse,
          priceCategoryId: this.catalog.categories.wholesale,
          comment: "Резерв",
          lines,
        },
        false,
      );
    }
  }

  /** A purchase entered last but dated in the past, so posting recalculates the cost of later sales. */
  private async backDatedPurchase(): Promise<void> {
    const date = at(10, 6, 30);
    const products = random.sample(this.catalog.products, 3);
    const lines = await this.lines(products, this.catalog.categories.purchase, date, () => 4, 0.9);

    await this.save({
      type: "purchase",
      date,
      counterpartyId: this.catalog.suppliers[0],
      warehouseId: this.mainWarehouse,
      comment: "Внесено заднім числом",
      lines,
    });
  }
}
