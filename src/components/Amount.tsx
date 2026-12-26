import { formatMoney, formatPrice, formatQuantity, toDecimal } from "@/lib/money";
import { cn } from "@/lib/utils";

const formats = { money: formatMoney, price: formatPrice, quantity: formatQuantity };

interface AmountProps {
  value: string;
  kind?: keyof typeof formats;
  /** Plus in green with a "+" sign, minus in red. */
  signed?: boolean;
  className?: string;
}

/** A number with digits of equal width, so columns of numbers line up. */
export function Amount({ value, kind = "money", signed = false, className }: AmountProps) {
  const number = toDecimal(value);
  const color = signed && !number.isZero() ? (number.isNegative() ? "text-tone-red" : "text-tone-green") : undefined;
  const sign = signed && number.isPositive() && !number.isZero() ? "+" : "";

  return (
    <span className={cn("whitespace-nowrap tabular-nums", color, className)}>
      {sign}
      {formats[kind](value)}
    </span>
  );
}
