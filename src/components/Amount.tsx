import { Text, type TextProps } from "@mantine/core";
import { formatMoney, formatPrice, formatQuantity, toDecimal } from "@/lib/money";

const formats = { money: formatMoney, price: formatPrice, quantity: formatQuantity };

interface AmountProps extends TextProps {
  value: string;
  kind?: keyof typeof formats;
  /** Plus in green with a "+" sign, minus in red. */
  signed?: boolean;
}

/** A number with digits of equal width, so columns of numbers line up. */
export function Amount({ value, kind = "money", signed = false, ...textProps }: AmountProps) {
  const number = toDecimal(value);
  const color = signed && !number.isZero() ? (number.isNegative() ? "red" : "green") : undefined;
  const sign = signed && number.isPositive() && !number.isZero() ? "+" : "";

  return (
    <Text component="span" inherit c={color} style={{ fontVariantNumeric: "tabular-nums" }} {...textProps}>
      {sign}
      {formats[kind](value)}
    </Text>
  );
}
