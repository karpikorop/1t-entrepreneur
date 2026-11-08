import { Decimal, allocateAmount, proportionalAmount, sum } from "@/lib/money";

/** A part of one batch that a document took or put back. Values are always positive. */
export interface BatchPortion {
  batchLineId: string;
  quantity: Decimal;
  cost: Decimal;
}

interface Batch {
  lineId: string;
  quantity: Decimal;
  cost: Decimal;
}

/** Takes goods from one batch. The cost is the batch's cost per unit, rounded so the parts add up exactly. */
function takePart(batch: Batch, quantity: Decimal): BatchPortion {
  const cost = proportionalAmount(batch.cost, quantity, batch.quantity);

  batch.quantity = batch.quantity.minus(quantity);
  batch.cost = batch.cost.minus(cost);
  return { batchLineId: batch.lineId, quantity, cost };
}

/** Batches of one product in FIFO order: the oldest purchase goes first. */
export class BatchPool {
  private readonly batches: Batch[] = [];
  private readonly byLine = new Map<string, Batch>();

  /** Adds goods to a batch. A new batch goes to the end, an existing one keeps its place. */
  add(lineId: string, quantity: Decimal, cost: Decimal): void {
    const existing = this.byLine.get(lineId);
    if (existing) {
      existing.quantity = existing.quantity.plus(quantity);
      existing.cost = existing.cost.plus(cost);
      return;
    }

    const batch = { lineId, quantity, cost };
    this.batches.push(batch);
    this.byLine.set(lineId, batch);
  }

  /** Takes goods from the oldest batches. Returns null when there are not enough goods. */
  takeFifo(quantity: Decimal): BatchPortion[] | null {
    return this.take(this.batches, quantity);
  }

  /** Takes goods only from the given batches, in the given order. Returns null when there are not enough goods. */
  takeFrom(lineIds: string[], quantity: Decimal): BatchPortion[] | null {
    const batches = lineIds.map((id) => this.byLine.get(id)).filter((batch): batch is Batch => batch !== undefined);
    return this.take(batches, quantity);
  }

  putBack(portions: BatchPortion[]): void {
    for (const portion of portions) {
      this.add(portion.batchLineId, portion.quantity, portion.cost);
    }
  }

  private take(batches: Batch[], quantity: Decimal): BatchPortion[] | null {
    const available = sum(batches.filter((batch) => batch.quantity.gt(0)).map((batch) => batch.quantity));
    if (available.lt(quantity)) return null;

    const portions: BatchPortion[] = [];
    let rest = quantity;

    for (const batch of batches) {
      if (rest.isZero()) break;
      if (batch.quantity.lte(0)) continue;

      const part = Decimal.min(rest, batch.quantity);
      portions.push(takePart(batch, part));
      rest = rest.minus(part);
    }
    return portions;
  }
}

/**
 * Parts of the sale's batches that a customer return puts back.
 * The return uses the cost the sale took, minus what earlier returns of this sale already put back.
 * Returns null when the return is larger than what is left to return.
 */
export function customerReturnPortions(
  taken: BatchPortion[],
  returned: BatchPortion[],
  quantity: Decimal,
): BatchPortion[] | null {
  const left = new BatchPool();

  for (const portion of taken) {
    left.add(portion.batchLineId, portion.quantity, portion.cost);
  }
  for (const portion of returned) {
    left.add(portion.batchLineId, portion.quantity.neg(), portion.cost.neg());
  }

  return left.takeFifo(quantity);
}

/** Splits a line amount between the batch portions by quantity. */
export const splitByPortions = (amount: Decimal, portions: BatchPortion[]): Decimal[] =>
  allocateAmount(
    amount,
    portions.map((portion) => portion.quantity),
  );
