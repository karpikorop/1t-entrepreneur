"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { type Control, useController, useFieldArray, type UseFormReturn, useWatch } from "react-hook-form";
import { Amount } from "@/components/Amount";
import { Panel } from "@/components/Panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { DocumentFormValues, FormLine, LineValue } from "@/lib/document-form";
import { lineAmount, sum, toDecimal, toPrice, toQuantity } from "@/lib/money";
import { isDecimal, toDecimalText } from "@/lib/numbers";
import { cn } from "@/lib/utils";
import type { ProductOption } from "@/server/document-form";
import { emptyLine } from "./form-values";
import { ProductPicker } from "./ProductPicker";

/** Amount of a line as the server saves it, or `null` while its quantity or price is not a number. */
function calculateAmount(line: FormLine): string | null {
  if (!isDecimal(line.quantity) || !isDecimal(line.price)) {
    return null;
  }
  return lineAmount(toQuantity(line.quantity), toPrice(line.price)).toString();
}

type NumberField = "quantity" | "price";

interface LineNumberProps {
  control: Control<DocumentFormValues>;
  name: `lines.${number}.${NumberField}`;
  label: string;
  /** Shows after the label on phones. */
  unitName?: string;
  productName: string;
}

function LineNumber({ control, name, label, unitName, productName }: LineNumberProps) {
  const { field, fieldState } = useController({ control, name });
  const error = fieldState.error?.message;

  return (
    <div className="min-w-0">
      <p className="pb-1 text-xs text-muted-foreground md:hidden" aria-hidden>
        {unitName ? `${label}, ${unitName}` : label}
      </p>
      <Input
        {...field}
        inputMode="decimal"
        aria-label={`${label}, ${productName}`}
        aria-invalid={error ? true : undefined}
        onChange={(event) => field.onChange(toDecimalText(event.currentTarget.value))}
        className="text-right tabular-nums"
      />
      {error && <p className="pt-1 text-xs text-destructive">{error}</p>}
    </div>
  );
}

interface LinesEditorProps {
  form: UseFormReturn<DocumentFormValues>;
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

/** The goods of a document. Without `fixed` the last line is always empty, so the next product needs no button. */
export function LinesEditor({ form: { control, setValue }, value, fixed, searchProducts }: LinesEditorProps) {
  const t = useTranslations("document.lines");
  const tf = useTranslations("documentForm");
  const { fields, append, remove } = useFieldArray({ control, name: "lines" });
  const lines = useWatch({ control, name: "lines" });

  const hasAmount = value !== "none";
  const rowClass = cn("grid gap-x-3 gap-y-2.5 md:px-5", phoneAreas, hasAmount ? pricedAreas : plainAreas);
  const filled = lines.filter((line) => line.productId);
  const total = sum(filled.flatMap((line) => calculateAmount(line) ?? [])).toString();

  const pick = (index: number, product: ProductOption) => {
    const line = lines[index];

    setValue(`lines.${index}`, {
      productId: product.id,
      productName: product.name,
      unitName: product.unitName,
      quantity: line.quantity || "1",
      price: product.price === null ? line.price : toDecimal(product.price).toString(),
    });
    if (index === lines.length - 1) {
      append(emptyLine, { shouldFocus: false });
    }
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
        {fields.map((field, index) => {
          const line = lines[index] ?? field;
          const amount = line.productId ? calculateAmount(line) : null;

          return (
            <li
              key={field.id}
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
                    value={line.productId ? { id: line.productId, name: line.productName } : null}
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
                  <div className="[grid-area:quantity]">
                    <LineNumber
                      control={control}
                      name={`lines.${index}.quantity`}
                      label={t("quantity")}
                      unitName={line.unitName}
                      productName={line.productName}
                    />
                  </div>
                  {hasAmount && (
                    <>
                      <div className="[grid-area:price]">
                        <LineNumber
                          control={control}
                          name={`lines.${index}.price`}
                          label={priceLabel}
                          productName={line.productName}
                        />
                      </div>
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
