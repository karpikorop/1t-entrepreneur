"use client";

import { Alert, Anchor, Badge, Divider, Group, Paper, Progress, SimpleGrid, Stack, Text, Title } from "@mantine/core";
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

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <Text size="xs" c="dimmed" mb={4}>
        {label}
      </Text>
      <Text size="sm" fw={500} component="div">
        {children}
      </Text>
    </div>
  );
}

function Stat({ label, note, children }: { label: string; note?: ReactNode; children: ReactNode }) {
  return (
    <div>
      <Text size="xs" c="dimmed" mb={4}>
        {label}
      </Text>
      <Text fz="xl" fw={500} lh={1.3} component="div">
        {children}
      </Text>
      {note && (
        <Text size="xs" c="dimmed" mt={4} component="div">
          {note}
        </Text>
      )}
    </div>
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

  /** The part of the kept goods that is paid, in percent. `null` when nothing is owed for the goods. */
  const owed = payment && toDecimal(document.total).minus(payment.returned);
  const paidPercent =
    payment && owed && owed.gt(0)
      ? Math.max(0, owed.minus(payment.unpaid).div(owed).times(100).round().toNumber())
      : null;

  const meta = [
    document.date ? t("dated", { date: formatDateTime(document.date, timeZone) }) : td("noDate"),
    t("createdOn", { date: formatDateTime(document.createdAt, timeZone) }),
    document.postedAt && t("postedOn", { date: formatDateTime(document.postedAt, timeZone) }),
  ].filter(Boolean);

  return (
    <Stack gap="md">
      <DocumentActions
        view={view}
        back={back}
        title={
          <Group gap="sm">
            <Title order={2}>{t("title", { type: td(`types.${document.type}`), number: document.number })}</Title>
            <DocumentStatusBadge type={document.type} status={document.status} />
          </Group>
        }
        meta={
          <Group gap={6} c="dimmed" fz="sm">
            {meta.map((item, index) => (
              <Text key={item} span inherit style={{ whiteSpace: "nowrap" }}>
                {index > 0 && "· "}
                {item}
              </Text>
            ))}
          </Group>
        }
      />

      {document.status === "deleted" && <Alert color="yellow">{t("deletedNotice")}</Alert>}

      {view.negativeCash && (
        <Alert color="yellow">
          {t("negativeCash", { account: document.cashAccountName ?? "", amount: formatMoney(view.negativeCash) })}
        </Alert>
      )}

      <Paper>
        {(fields.length > 0 || document.comment) && (
          <>
            <Stack gap="md" px="lg" py="md">
              {fields.length > 0 && (
                <SimpleGrid cols={{ base: 1, xs: 2, md: 3 }} spacing="lg" verticalSpacing="md">
                  {fields.map((field) => (
                    <Field key={field} label={t(`fields.${field}`)}>
                      {fieldValue[field]}
                    </Field>
                  ))}
                </SimpleGrid>
              )}
              {document.comment && (
                <div>
                  <Text size="xs" c="dimmed" mb={4}>
                    {t("fields.comment")}
                  </Text>
                  <Text size="sm">{document.comment}</Text>
                </div>
              )}
            </Stack>
            <Divider color="gray.2" />
          </>
        )}

        <Stack gap="md" px="lg" py="md">
          <Group gap="xl" align="flex-start">
            {document.type === "opening_debt" ? (
              <Stat
                label={t("summary.total")}
                note={t(toDecimal(document.total).isNegative() ? "debtSign.negative" : "debtSign.positive")}
              >
                <Amount value={document.total} signed fw={600} />
              </Stat>
            ) : (
              <Stat label={t("summary.total")}>
                <Amount value={document.total} fw={600} />
              </Stat>
            )}
            {payment && (
              <>
                {toDecimal(payment.returned).gt(0) && (
                  <Stat label={t("summary.returned")}>
                    <Amount value={payment.returned} />
                  </Stat>
                )}
                <Stat label={t("summary.paid")}>
                  <Amount value={payment.paid} />
                </Stat>
                {toDecimal(payment.refunded).gt(0) && (
                  <Stat label={t("summary.refunded")}>
                    <Amount value={payment.refunded} />
                  </Stat>
                )}
                <Stat
                  label={t("summary.unpaid")}
                  note={
                    overdueDays > 0 && (
                      <Badge color="red" variant="light">
                        {t("summary.overdue", { days: overdueDays })}
                      </Badge>
                    )
                  }
                >
                  <Amount value={payment.unpaid} c={toDecimal(payment.unpaid).gt(0) ? "red" : undefined} />
                </Stat>
                {toDecimal(payment.overpaid).gt(0) && (
                  <Stat label={t(document.type === "sale" ? "summary.weOwe" : "summary.owedToUs")}>
                    <Amount value={payment.overpaid} c="orange" />
                  </Stat>
                )}
              </>
            )}
            {profit && (
              <Stat label={t("summary.profit")} note={t("summary.costNote", { amount: formatMoney(profit.cost) })}>
                <Amount value={profit.profit} signed />
              </Stat>
            )}
          </Group>

          {paidPercent !== null && (
            <Stack gap={6}>
              <Progress value={Math.min(paidPercent, 100)} color="green" size="sm" />
              <Text size="xs" c="dimmed">
                {t("summary.paidShare", { percent: paidPercent })}
              </Text>
            </Stack>
          )}
        </Stack>
      </Paper>
    </Stack>
  );
}
