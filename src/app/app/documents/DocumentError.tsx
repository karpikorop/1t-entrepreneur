"use client";

import { Alert, Anchor, List } from "@mantine/core";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { documentHref } from "@/lib/document-sections";
import { formatMoney, formatQuantity } from "@/lib/money";
import type { DocumentActionError } from "@/server/document-errors";

/** Why a document was not saved or posted, with the goods that are missing or the documents in the way. */
export function DocumentError({ error }: { error: DocumentActionError }) {
  const t = useTranslations("documentErrors");
  const td = useTranslations("documents.types");
  const { shortages = [], cashShortages = [], dependents = [] } = error;

  const { field } = error;
  const text =
    error.code === "INVALID_DOCUMENT" && (field === "date" || field === "lines")
      ? t(`fields.${field}`)
      : t(error.code, { product: error.productName ?? "", amount: formatMoney(error.amount ?? "0") });

  return (
    <Alert color="red">
      {text}
      {shortages.length > 0 && (
        <List size="sm" mt="xs">
          {shortages.map((shortage) => (
            <List.Item key={`${shortage.productName}:${shortage.warehouseName}`}>
              {t("shortage", {
                product: shortage.productName,
                quantity: formatQuantity(shortage.quantity),
                warehouse: shortage.warehouseName,
              })}
            </List.Item>
          ))}
        </List>
      )}
      {cashShortages.length > 0 && (
        <List size="sm" mt="xs">
          {cashShortages.map((shortage) => (
            <List.Item key={shortage.cashAccountName}>
              {t("cashShortage", { account: shortage.cashAccountName, amount: formatMoney(shortage.amount) })}
            </List.Item>
          ))}
        </List>
      )}
      {dependents.length > 0 && (
        <List size="sm" mt="xs">
          {dependents.map((dependent) => (
            <List.Item key={dependent.id}>
              <Anchor component={Link} href={documentHref(dependent.id, null)} inherit>
                {td(dependent.type)} № {dependent.number}
              </Anchor>
            </List.Item>
          ))}
        </List>
      )}
    </Alert>
  );
}
