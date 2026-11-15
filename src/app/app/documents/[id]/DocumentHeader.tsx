"use client";

import { Alert, Anchor, Group, Paper, SimpleGrid, Stack, Text, Title } from "@mantine/core";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Amount } from "@/components/Amount";
import { DocumentStatusBadge } from "@/components/DocumentStatusBadge";
import { useTimeZone } from "@/components/TimeZoneProvider";
import type { DocumentType } from "@/db/schema";
import { daysBetween, formatCalendarDate, formatDateTime } from "@/lib/dates";
import { documentHref, documentSections } from "@/lib/document-sections";
import { formatMoney, toDecimal } from "@/lib/money";
import type { DocumentView } from "@/server/document-view";
import { DocumentActions } from "./DocumentActions";

type Field =
  | "customer"
  | "supplier"
  | "counterparty"
  | "warehouse"
  | "fromWarehouse"
  | "toWarehouse"
  | "priceCategory"
  | "releasedBy"
  | "paymentDueDate"
  | "externalNumber"
  | "base"
  | "cashAccount";

/** Header fields of each document type, in the order they are shown. */
const fieldsByType: Record<DocumentType, Field[]> = {
  sale: ["customer", "warehouse", "priceCategory", "releasedBy", "paymentDueDate"],
  purchase: ["supplier", "warehouse", "priceCategory", "externalNumber", "paymentDueDate"],
  customer_return: ["counterparty", "warehouse", "base"],
  supplier_return: ["counterparty", "warehouse", "base"],
  customer_payment: ["counterparty", "cashAccount", "base"],
  supplier_payment: ["counterparty", "cashAccount", "base"],
  customer_refund: ["counterparty", "cashAccount", "base"],
  supplier_refund: ["counterparty", "cashAccount", "base"],
  transfer: ["fromWarehouse", "toWarehouse"],
  write_off: ["warehouse"],
  surplus: ["warehouse"],
  opening_stock: ["warehouse"],
  cash_adjustment: ["cashAccount"],
  opening_debt: ["counterparty"],
};

interface DocumentHeaderProps {
  view: DocumentView;
  back: string | null;
  /** "YYYY-MM-DD" in the organization's time zone. */
  today: string;
}

function Value({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Group gap="xs" wrap="nowrap" align="baseline">
      <Text size="sm" c="dimmed" miw={130}>
        {label}
      </Text>
      <Text size="sm" component="div">
        {children}
      </Text>
    </Group>
  );
}

export function DocumentHeader({ view, back, today }: DocumentHeaderProps) {
  const t = useTranslations("document");
  const td = useTranslations("documents");
  const timeZone = useTimeZone();
  const { document, base, payment, profit } = view;

  const counterpartyLink = document.counterpartyId && (
    <Anchor
      component={Link}
      href={`${documentSections.all.href}?counterparty=${document.counterpartyId}&period=all`}
      inherit
    >
      {document.counterpartyName}
    </Anchor>
  );

  const fieldValue: Record<Field, ReactNode> = {
    customer: counterpartyLink,
    supplier: counterpartyLink,
    counterparty: counterpartyLink,
    warehouse: document.warehouseName,
    fromWarehouse: document.warehouseName,
    toWarehouse: document.targetWarehouseName,
    priceCategory: document.priceCategoryName,
    releasedBy: document.releasedByName,
    paymentDueDate: document.paymentDueDate && formatCalendarDate(document.paymentDueDate),
    externalNumber: document.externalNumber,
    cashAccount: document.cashAccountName,
    base: base && (
      <Anchor component={Link} href={documentHref(base.id, back)} inherit>
        {td(`types.${base.type}`)} № {base.number}
      </Anchor>
    ),
  };
  const fields = fieldsByType[document.type].filter((field) => fieldValue[field]);

  const overdueDays =
    payment && document.paymentDueDate && toDecimal(payment.unpaid).gt(0) && document.paymentDueDate < today
      ? daysBetween(document.paymentDueDate, today)
      : 0;

  return (
    <Stack gap="md">
      <Group gap="sm" align="center">
        <Title order={2}>
          {t("title", { type: td(`types.${document.type}`), number: document.number })}{" "}
          <Text component="span" inherit fw={400} c="dimmed">
            {document.date ? t("dated", { date: formatDateTime(document.date, timeZone) }) : `· ${td("noDate")}`}
          </Text>
        </Title>
        <DocumentStatusBadge type={document.type} status={document.status} />
      </Group>

      <DocumentActions view={view} back={back} />

      {document.status === "deleted" && <Alert color="yellow">{t("deletedNotice")}</Alert>}

      {view.negativeCash && (
        <Alert color="yellow">
          {t("negativeCash", { account: document.cashAccountName ?? "", amount: formatMoney(view.negativeCash) })}
        </Alert>
      )}

      <Paper p="md">
        <SimpleGrid cols={{ base: 1, md: 2 }} spacing="xl">
          <Stack gap={6}>
            {fields.map((field) => (
              <Value key={field} label={t(`fields.${field}`)}>
                {fieldValue[field]}
              </Value>
            ))}
            {document.comment && <Value label={t("fields.comment")}>{document.comment}</Value>}
            <Value label={t("fields.createdAt")}>{formatDateTime(document.createdAt, timeZone)}</Value>
            {document.postedAt && (
              <Value label={t("fields.postedAt")}>{formatDateTime(document.postedAt, timeZone)}</Value>
            )}
          </Stack>

          <Stack gap={6}>
            <Value label={t("summary.total")}>
              {document.type === "opening_debt" ? (
                <>
                  <Amount value={document.total} signed fw={600} />{" "}
                  <Text component="span" inherit c="dimmed">
                    {t(toDecimal(document.total).isNegative() ? "debtSign.negative" : "debtSign.positive")}
                  </Text>
                </>
              ) : (
                <Amount value={document.total} fw={600} />
              )}
            </Value>
            {payment && (
              <>
                {toDecimal(payment.returned).gt(0) && (
                  <Value label={t("summary.returned")}>
                    <Amount value={payment.returned} />
                  </Value>
                )}
                <Value label={t("summary.paid")}>
                  <Amount value={payment.paid} />
                </Value>
                {toDecimal(payment.refunded).gt(0) && (
                  <Value label={t("summary.refunded")}>
                    <Amount value={payment.refunded} />
                  </Value>
                )}
                <Value label={t("summary.unpaid")}>
                  <Amount value={payment.unpaid} c={toDecimal(payment.unpaid).gt(0) ? "red" : undefined} />
                  {overdueDays > 0 && (
                    <Text component="span" inherit c="red">
                      {" "}
                      · {t("summary.overdue", { days: overdueDays })}
                    </Text>
                  )}
                </Value>
                {toDecimal(payment.overpaid).gt(0) && (
                  <Value label={t(document.type === "sale" ? "summary.weOwe" : "summary.owedToUs")}>
                    <Amount value={payment.overpaid} c="orange" />
                  </Value>
                )}
              </>
            )}
            {profit && (
              <>
                <Value label={t("summary.cost")}>
                  <Amount value={profit.cost} />
                </Value>
                <Value label={t("summary.profit")}>
                  <Amount value={profit.profit} signed />
                </Value>
              </>
            )}
          </Stack>
        </SimpleGrid>
      </Paper>
    </Stack>
  );
}
