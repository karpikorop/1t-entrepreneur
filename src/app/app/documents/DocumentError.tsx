"use client";

import { useTranslations } from "next-intl";
import { TextLink } from "@/components/TextLink";
import { Notice } from "@/components/Notice";
import { documentHref } from "@/lib/document-sections";
import { formatMoney, formatQuantity } from "@/lib/money";
import type { DocumentActionError } from "@/server/document-errors";

const listClass = "mt-2 list-disc space-y-1 pl-4 marker:text-tone-red";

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
    <Notice tone="red">
      {text}
      {shortages.length > 0 && (
        <ul className={listClass}>
          {shortages.map((shortage) => (
            <li key={`${shortage.productName}:${shortage.warehouseName}`}>
              {t("shortage", {
                product: shortage.productName,
                quantity: formatQuantity(shortage.quantity),
                warehouse: shortage.warehouseName,
              })}
            </li>
          ))}
        </ul>
      )}
      {cashShortages.length > 0 && (
        <ul className={listClass}>
          {cashShortages.map((shortage) => (
            <li key={shortage.cashAccountName}>
              {t("cashShortage", { account: shortage.cashAccountName, amount: formatMoney(shortage.amount) })}
            </li>
          ))}
        </ul>
      )}
      {dependents.length > 0 && (
        <ul className={listClass}>
          {dependents.map((dependent) => (
            <li key={dependent.id}>
              <TextLink href={documentHref(dependent.id, null)}>
                {td(dependent.type)} № {dependent.number}
              </TextLink>
            </li>
          ))}
        </ul>
      )}
    </Notice>
  );
}
