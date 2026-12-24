"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Amount } from "@/components/Amount";
import { DocumentStatusBadge } from "@/components/DocumentStatusBadge";
import { DocumentTypeIcon } from "@/components/DocumentTypeIcon";
import { Panel } from "@/components/Panel";
import { TextLink } from "@/components/TextLink";
import { useTimeZone } from "@/components/TimeZoneProvider";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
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
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium break-words">{children}</dd>
    </div>
  );
}

function Stat({ label, note, children }: { label: string; note?: ReactNode; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-xl leading-tight font-semibold tracking-tight">{children}</dd>
      {note && <dd className="mt-1 text-xs text-muted-foreground">{note}</dd>}
    </div>
  );
}

export function DocumentHeader({ view, back, today }: DocumentHeaderProps) {
  const t = useTranslations("document");
  const td = useTranslations("documents");
  const timeZone = useTimeZone();
  const { document, base, payment, profit } = view;

  const counterpartyLink = document.counterpartyId && (
    <TextLink href={`${documentSections.all.href}?counterparty=${document.counterpartyId}&period=all`}>
      {document.counterpartyName}
    </TextLink>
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
      <TextLink href={documentHref(base.id, back)}>
        {td(`types.${base.type}`)} № {base.number}
      </TextLink>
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
    <div className="flex flex-col gap-5">
      <DocumentActions
        view={view}
        back={back}
        title={
          <div className="flex items-start gap-3">
            <DocumentTypeIcon type={document.type} size="lg" />
            <h1 className="flex min-h-10 min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xl leading-tight font-semibold tracking-tight md:text-[1.375rem]">
              {t("title", { type: td(`types.${document.type}`), number: document.number })}
              <DocumentStatusBadge type={document.type} status={document.status} />
            </h1>
          </div>
        }
        meta={
          <p className="flex flex-wrap gap-x-1.5 text-[0.8125rem] text-muted-foreground tabular-nums">
            {meta.map((item, index) => (
              <span key={item} className="whitespace-nowrap">
                {index > 0 && "· "}
                {item}
              </span>
            ))}
          </p>
        }
      />

      {document.status === "deleted" && <Alert tone="amber">{t("deletedNotice")}</Alert>}

      {view.negativeCash && (
        <Alert tone="amber">
          {t("negativeCash", { account: document.cashAccountName ?? "", amount: formatMoney(view.negativeCash) })}
        </Alert>
      )}

      <Panel className="rounded-xl border">
        <div className="flex flex-col gap-4 p-4 md:p-5">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:flex sm:flex-wrap sm:gap-x-12">
            {document.type === "opening_debt" ? (
              <Stat
                label={t("summary.total")}
                note={t(toDecimal(document.total).isNegative() ? "debtSign.negative" : "debtSign.positive")}
              >
                <Amount value={document.total} signed />
              </Stat>
            ) : (
              <Stat label={t("summary.total")}>
                <Amount value={document.total} />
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
                  note={overdueDays > 0 && <Badge tone="red">{t("summary.overdue", { days: overdueDays })}</Badge>}
                >
                  <Amount
                    value={payment.unpaid}
                    className={toDecimal(payment.unpaid).gt(0) ? "text-tone-red" : undefined}
                  />
                </Stat>
                {toDecimal(payment.overpaid).gt(0) && (
                  <Stat label={t(document.type === "sale" ? "summary.weOwe" : "summary.owedToUs")}>
                    <Amount value={payment.overpaid} className="text-tone-amber" />
                  </Stat>
                )}
              </>
            )}
            {profit && (
              <Stat label={t("summary.profit")} note={t("summary.costNote", { amount: formatMoney(profit.cost) })}>
                <Amount value={profit.profit} signed />
              </Stat>
            )}
          </dl>

          {paidPercent !== null && (
            <div className="flex items-center gap-3">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
                <div
                  className="h-full rounded-full bg-tone-green"
                  style={{ width: `${Math.min(paidPercent, 100)}%` }}
                />
              </div>
              <span className="text-xs text-muted-foreground tabular-nums">
                {t("summary.paidShare", { percent: paidPercent })}
              </span>
            </div>
          )}
        </div>

        {(fields.length > 0 || document.comment) && (
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-t p-4 md:grid-cols-3 md:p-5">
            {fields.map((field) => (
              <Field key={field} label={t(`fields.${field}`)}>
                {fieldValue[field]}
              </Field>
            ))}
            {document.comment && (
              <div className="col-span-full">
                <Field label={t("fields.comment")}>{document.comment}</Field>
              </div>
            )}
          </dl>
        )}
      </Panel>
    </div>
  );
}
