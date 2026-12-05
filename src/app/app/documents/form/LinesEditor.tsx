"use client";

import { ActionIcon, Table, Text, TextInput } from "@mantine/core";
import type { UseFormReturnType } from "@mantine/form";
import { randomId } from "@mantine/hooks";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Amount } from "@/components/Amount";
import type { DocumentFormValues, FormLine, LineValue } from "@/lib/document-form";
import { lineAmount, sum, toDecimal } from "@/lib/money";
import type { ProductOption } from "@/server/document-form";
import { isDecimal, toDecimalText } from "@/lib/numbers";
import { ProductPicker } from "./ProductPicker";

const emptyLine = (): FormLine => ({
  key: randomId(),
  productId: null,
  productName: "",
  unitName: "",
  quantity: "",
  price: "",
});

/** Keeps one empty line at the end, so the next product can be entered without a button. */
export function withEmptyLine(lines: FormLine[]): FormLine[] {
  return lines.at(-1)?.productId === null ? lines : [...lines, emptyLine()];
}

/** Amount of a line, or `null` while its quantity or price is not a number. */
function amountOf(line: FormLine): string | null {
  if (!isDecimal(line.quantity) || !isDecimal(line.price)) return null;
  return lineAmount(line.quantity, line.price).toString();
}

interface LinesEditorProps {
  form: UseFormReturnType<DocumentFormValues>;
  value: LineValue;
  /** The goods are set by the base document: no product can be added or replaced. */
  fixed: boolean;
  searchProducts: (query: string) => Promise<ProductOption[]>;
}

export function LinesEditor({ form, value, fixed, searchProducts }: LinesEditorProps) {
  const t = useTranslations("document.lines");
  const tf = useTranslations("documentForm");
  const { lines } = form.getValues();

  const pick = (index: number, product: ProductOption) => {
    const line: FormLine = {
      ...lines[index],
      productId: product.id,
      productName: product.name,
      unitName: product.unitName,
      quantity: lines[index].quantity || "1",
      price: product.price === null ? lines[index].price : toDecimal(product.price).toString(),
    };
    form.setFieldValue("lines", withEmptyLine(lines.map((current, i) => (i === index ? line : current))));
  };

  const remove = (index: number) => {
    const left = lines.filter((_, i) => i !== index);
    form.setFieldValue("lines", fixed ? left : withEmptyLine(left));
    form.clearErrors();
  };

  const numberProps = (index: number, field: "quantity" | "price") => {
    const { onChange, ...props } = form.getInputProps(`lines.${index}.${field}`);
    return {
      ...props,
      inputMode: "decimal" as const,
      styles: { input: { textAlign: "right" as const } },
      onChange: (event: React.ChangeEvent<HTMLInputElement>) => onChange(toDecimalText(event.currentTarget.value)),
    };
  };

  const hasAmount = value !== "none";
  const total = sum(lines.flatMap((line) => (line.productId ? (amountOf(line) ?? []) : []))).toString();

  return (
    <Table withTableBorder verticalSpacing={6}>
      <Table.Thead>
        <Table.Tr>
          <Table.Th w={44}>{t("no")}</Table.Th>
          <Table.Th>{t("product")}</Table.Th>
          <Table.Th w={70}>{t("unit")}</Table.Th>
          <Table.Th w={130} ta="right">
            {t("quantity")}
          </Table.Th>
          {hasAmount && (
            <>
              <Table.Th w={150} ta="right">
                {t(value === "cost" ? "cost" : "price")}
              </Table.Th>
              <Table.Th w={130} ta="right">
                {t("amount")}
              </Table.Th>
            </>
          )}
          <Table.Th w={44} />
        </Table.Tr>
      </Table.Thead>

      <Table.Tbody>
        {lines.map((line, index) => {
          const amount = line.productId ? amountOf(line) : null;

          return (
            <Table.Tr key={line.key}>
              <Table.Td>
                <Text size="sm" c="dimmed">
                  {index + 1}
                </Text>
              </Table.Td>
              <Table.Td>
                {fixed ? (
                  line.productName
                ) : (
                  <ProductPicker
                    productName={line.productName}
                    search={searchProducts}
                    onPick={(product) => pick(index, product)}
                  />
                )}
              </Table.Td>
              <Table.Td>{line.unitName}</Table.Td>
              <Table.Td>{line.productId && <TextInput {...numberProps(index, "quantity")} />}</Table.Td>
              {hasAmount && (
                <>
                  <Table.Td>{line.productId && <TextInput {...numberProps(index, "price")} />}</Table.Td>
                  <Table.Td ta="right">{amount && <Amount value={amount} />}</Table.Td>
                </>
              )}
              <Table.Td>
                {line.productId && (
                  <ActionIcon
                    variant="subtle"
                    color="gray"
                    tabIndex={-1}
                    aria-label={tf("removeLine")}
                    onClick={() => remove(index)}
                  >
                    <X size={16} />
                  </ActionIcon>
                )}
              </Table.Td>
            </Table.Tr>
          );
        })}
      </Table.Tbody>

      {hasAmount && (
        <Table.Tfoot>
          <Table.Tr>
            <Table.Th colSpan={5}>{t("total")}</Table.Th>
            <Table.Th ta="right">
              <Amount value={total} fw={600} />
            </Table.Th>
            <Table.Th />
          </Table.Tr>
        </Table.Tfoot>
      )}
    </Table>
  );
}
