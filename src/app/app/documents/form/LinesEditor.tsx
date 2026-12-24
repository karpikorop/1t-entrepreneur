"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Amount } from "@/components/Amount";
import { Panel } from "@/components/Panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { FormLine, LineValue } from "@/lib/document-form";
import { lineAmount, sum, toDecimal, toPrice, toQuantity } from "@/lib/money";
import { isDecimal, toDecimalText } from "@/lib/numbers";
import { cn } from "@/lib/utils";
import type { ProductOption } from "@/server/document-form";
import { ProductPicker } from "./ProductPicker";

let createdLines = 0;

const createEmptyLine = (): FormLine => ({
  key: `new-${++createdLines}`,
  productId: null,
  productName: "",
  unitName: "",
  quantity: "",
  price: "",
});

/** Keeps one empty line at the end, so the next product can be entered without a button. */
export function withEmptyLine(lines: FormLine[]): FormLine[] {
  return lines.at(-1)?.productId === null ? lines : [...lines, createEmptyLine()];
}

/** Amount of a line as the server saves it, or `null` while its quantity or price is not a number. */
function calculateAmount(line: FormLine): string | null {
  if (!isDecimal(line.quantity) || !isDecimal(line.price)) {
    return null;
  }
  return lineAmount(toQuantity(line.quantity), toPrice(line.price)).toString();
}

type NumberField = "quantity" | "price";

/** The key of the error of one number in a line. */
export const buildLineErrorKey = (line: FormLine, field: NumberField): string => `${line.key}.${field}`;

interface LinesEditorProps {
  lines: FormLine[];
  /** Error texts by `buildLineErrorKey()`. */
  errors: Record<string, string>;
  onChange: (lines: FormLine[]) => void;
  value: LineValue;
  /** The goods are set by the base document: no product can be added or replaced. */
  fixed: boolean;
  searchProducts: (query: string) => Promise<ProductOption[]>;
}

/** A phone shows a line in two rows, a wide screen shows it as a row of a table. */
const phoneAreas =
  "[grid-template-areas:'product_product_remove'_'quantity_price_amount'] grid-cols-[1fr_1fr_minmax(4.5rem,auto)]";
const pricedAreas =
  "md:[grid-template-areas:'no_product_unit_quantity_price_amount_remove'] md:grid-cols-[1.75rem_minmax(0,1fr)_3rem_7rem_8rem_7.5rem_2rem]";
const plainAreas =
  "md:[grid-template-areas:'no_product_unit_quantity_remove'] md:grid-cols-[1.75rem_minmax(0,1fr)_3rem_8rem_2rem]";

export function LinesEditor({ lines, errors, onChange, value, fixed, searchProducts }: LinesEditorProps) {
  const t = useTranslations("document.lines");
  const tf = useTranslations("documentForm");

  const hasAmount = value !== "none";
  const rowClass = cn("grid gap-x-3 gap-y-2.5 md:px-5", phoneAreas, hasAmount ? pricedAreas : plainAreas);
  const filled = lines.filter((line) => line.productId);
  const total = sum(filled.flatMap((line) => calculateAmount(line) ?? [])).toString();

  const change = (index: number, patch: Partial<FormLine>) =>
    lines.map((line, current) => (current === index ? { ...line, ...patch } : line));

  const pick = (index: number, product: ProductOption) =>
    onChange(
      withEmptyLine(
        change(index, {
          productId: product.id,
          productName: product.name,
          unitName: product.unitName,
          quantity: lines[index].quantity || "1",
          price: product.price === null ? lines[index].price : toDecimal(product.price).toString(),
        }),
      ),
    );

  const remove = (index: number) => {
    const left = lines.filter((_, current) => current !== index);
    onChange(fixed ? left : withEmptyLine(left));
  };

  const renderNumber = (line: FormLine, index: number, field: NumberField, label: string) => {
    const error = errors[buildLineErrorKey(line, field)];

    return (
      <div className="min-w-0">
        <p className="pb-1 text-xs text-muted-foreground md:hidden" aria-hidden>
          {field === "quantity" && line.unitName ? `${label}, ${line.unitName}` : label}
        </p>
        <Input
          inputMode="decimal"
          aria-label={`${label}, ${line.productName}`}
          aria-invalid={error ? true : undefined}
          value={line[field]}
          onChange={(event) => onChange(change(index, { [field]: toDecimalText(event.currentTarget.value) }))}
          className="text-right tabular-nums"
        />
        {error && <p className="pt-1 text-xs text-destructive">{error}</p>}
      </div>
    );
  };

  const priceLabel = t(value === "cost" ? "cost" : "price");

  return (
    <Panel title={t("title")} note={filled.length > 0 && t("count", { count: filled.length })}>
      <div className={cn(rowClass, "border-b bg-muted py-2 text-xs font-medium text-muted-foreground max-md:hidden")}>
        <span>{t("no")}</span>
        <span>{t("product")}</span>
        <span>{t("unit")}</span>
        <span className="text-right">{t("quantity")}</span>
        {hasAmount && (
          <>
            <span className="text-right">{priceLabel}</span>
            <span className="text-right">{t("amount")}</span>
          </>
        )}
      </div>

      <ol className="flex flex-col gap-2.5 md:gap-0 md:divide-y">
        {lines.map((line, index) => {
          const amount = line.productId ? calculateAmount(line) : null;

          return (
            <li
              key={line.key}
              className={cn(rowClass, "items-start max-md:rounded-xl max-md:border max-md:p-3 md:py-2")}
            >
              <span className="flex h-9 items-center text-muted-foreground tabular-nums [grid-area:no] max-md:hidden">
                {index + 1}
              </span>
              <div className={cn("min-w-0 [grid-area:product]", !line.productId && "max-md:col-span-full")}>
                {fixed ? (
                  <p className="flex min-h-9 items-center font-medium">{line.productName}</p>
                ) : (
                  <ProductPicker
                    label={t("product")}
                    productName={line.productName}
                    search={searchProducts}
                    onPick={(product) => pick(index, product)}
                  />
                )}
              </div>
              {line.productId && (
                <>
                  <span className="flex h-9 items-center text-muted-foreground [grid-area:unit] max-md:hidden">
                    {line.unitName}
                  </span>
                  <div className="[grid-area:quantity]">{renderNumber(line, index, "quantity", t("quantity"))}</div>
                  {hasAmount && (
                    <>
                      <div className="[grid-area:price]">{renderNumber(line, index, "price", priceLabel)}</div>
                      <div className="min-w-0 text-right [grid-area:amount]">
                        <p className="pb-1 text-xs text-muted-foreground md:hidden">{t("amount")}</p>
                        <p className="flex h-10 items-center justify-end font-medium md:h-9">
                          {amount && <Amount value={amount} />}
                        </p>
                      </div>
                    </>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    tabIndex={-1}
                    aria-label={tf("removeLine")}
                    onClick={() => remove(index)}
                    className="justify-self-end [grid-area:remove] md:w-8"
                  >
                    <X />
                  </Button>
                </>
              )}
            </li>
          );
        })}
      </ol>

      {hasAmount && (
        <div className="flex items-baseline justify-between gap-4 border-t pt-3 text-base font-semibold max-md:mt-3 md:bg-muted md:px-5 md:py-3 md:pr-16 md:text-sm">
          <span>{t("total")}</span>
          <Amount value={total} />
        </div>
      )}
    </Panel>
  );
}
