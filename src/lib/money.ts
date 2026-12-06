import Decimal from "decimal.js";

export { Decimal };

/** Accepts a numeric value as Drizzle returns it (a string) or as a Decimal. */
export type NumericValue = string | Decimal;

export const toDecimal = (value: NumericValue): Decimal => new Decimal(value);

export const roundMoney = (value: Decimal): Decimal => value.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

/** Formats a value for a numeric(15,2) column. */
export const toMoney = (value: NumericValue): string => toDecimal(value).toFixed(2, Decimal.ROUND_HALF_UP);

/** Formats a value for a numeric(15,4) column. */
export const toPrice = (value: NumericValue): string => toDecimal(value).toFixed(4, Decimal.ROUND_HALF_UP);

/** Formats a value for a numeric(13,3) column. */
export const toQuantity = (value: NumericValue): string => toDecimal(value).toFixed(3, Decimal.ROUND_HALF_UP);

export const sum = (values: NumericValue[]): Decimal =>
  values.reduce<Decimal>((total, value) => total.plus(value), new Decimal(0));

/** Line amount: quantity × price, rounded to cents. */
export const lineAmount = (quantity: NumericValue, price: NumericValue): Decimal =>
  roundMoney(toDecimal(quantity).times(price));

/**
 * Takes `part` of a `whole` that is worth `amount`, rounded to cents.
 * Taking the whole returns the exact amount, so repeated parts always add up to it.
 */
export function proportionalAmount(amount: NumericValue, part: NumericValue, whole: NumericValue): Decimal {
  const partValue = toDecimal(part);
  if (partValue.eq(whole)) return toDecimal(amount);
  if (toDecimal(whole).isZero()) return new Decimal(0);
  return roundMoney(toDecimal(amount).times(partValue).div(whole));
}

/** Splits an amount by weights, rounded to cents. The last share takes the rest, so shares add up exactly. */
export function allocateAmount(amount: NumericValue, weights: NumericValue[]): Decimal[] {
  let restAmount = toDecimal(amount);
  let restWeight = sum(weights);
  return weights.map((weight) => {
    const share = proportionalAmount(restAmount, weight, restWeight);
    restAmount = restAmount.minus(share);
    restWeight = restWeight.minus(weight);
    return share;
  });
}

/** Rounds to `decimals` and groups thousands with a no-break space: "1250.5" → "1 250.50". */
export function formatNumber(value: NumericValue, decimals: number): string {
  const [whole, fraction] = toDecimal(value).toFixed(decimals, Decimal.ROUND_HALF_UP).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return fraction ? `${grouped}.${fraction}` : grouped;
}

export const formatMoney = (value: NumericValue): string => formatNumber(value, 2);

/** A price with 2 decimals, or up to 4 when the price has them: "28.7100" → "28.71", "0.0125" → "0.0125". */
export function formatPrice(value: NumericValue): string {
  const price = toDecimal(value).toDecimalPlaces(4, Decimal.ROUND_HALF_UP);
  return formatNumber(price, Math.max(2, price.decimalPlaces()));
}

/** A quantity without trailing zeros: "5.000" → "5", "2.500" → "2.5". */
export function formatQuantity(value: NumericValue): string {
  const quantity = toDecimal(value);
  return formatNumber(quantity, quantity.decimalPlaces());
}
