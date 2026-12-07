import { useTranslations } from "next-intl";
import { Sheet, sheetClasses, SheetSigns, SheetTitle } from "@/components/print/Sheet";
import { formatAmountInWords } from "@/lib/amount-in-words";
import { formatDate } from "@/lib/dates";
import type { DocumentPrintForm, PrintParty, PrintWarehouse } from "@/lib/document-print";
import { formatMoney, formatPrice, formatQuantity } from "@/lib/money";
import type { DocumentView } from "@/server/document-view";

/** What the printed sheet needs besides the document itself. */
export interface DocumentPrint {
  form: DocumentPrintForm;
  firm: PrintParty;
  /** `null` for a document without a counterparty. */
  counterparty: PrintParty | null;
  /** Code of the base currency. */
  currency: string;
  timeZone: string;
}

/** The document as a strict sheet of paper. It shows only in print. */
export function DocumentPrintSheet({ view, print }: { view: DocumentView; print: DocumentPrint }) {
  const t = useTranslations("document.print");
  const tf = useTranslations("document.fields");
  const tl = useTranslations("document.lines");
  const tt = useTranslations("documents.types");
  const { document, lines, base } = view;
  const { form, currency } = print;

  const type = t(`types.${form.type}`);
  const title = document.date
    ? t("titleDated", { type, number: document.number, date: formatDate(document.date, print.timeZone) })
    : t("title", { type, number: document.number });

  const describeParty = (party: PrintParty) =>
    [
      party.name,
      party.edrpou && t("edrpou", { value: party.edrpou }),
      party.ipn && t("ipn", { value: party.ipn }),
      party.address,
      party.phone && t("phone", { value: party.phone }),
      party.bankDetails,
    ]
      .filter(Boolean)
      .join(", ");

  const warehouseNames: Record<PrintWarehouse, string | null> = {
    warehouse: document.warehouseName,
    fromWarehouse: document.warehouseName,
    toWarehouse: document.targetWarehouseName,
  };

  const details = [
    ...form.parties.map(({ role, side }) => {
      const party = side === "firm" ? print.firm : print.counterparty;
      return { label: t(`roles.${role}`), value: party && describeParty(party) };
    }),
    ...form.warehouses.map((field) => ({ label: tf(field), value: warehouseNames[field] })),
    {
      label: t("base"),
      value: base && t("baseValue", { type: tt(base.type), number: base.number }),
    },
  ];

  const total = formatMoney(document.total);
  const words = form.priced ? formatAmountInWords(document.total, currency) : null;
  const [firstSigner, ...otherSigners] = form.signers.map((signer) => t(`signers.${signer}`));
  /** The first signer is the side that gives the goods, so it gets the name of the employee who released them. */
  const signers = [
    document.releasedByName ? t("signerNamed", { role: firstSigner, name: document.releasedByName }) : firstSigner,
    ...otherSigners,
  ];

  return (
    <Sheet>
      <SheetTitle title={title} />
      {details.map(
        (detail) =>
          detail.value && (
            <div key={detail.label}>
              <b>{detail.label}:</b> {detail.value}
            </div>
          ),
      )}

      <table className={sheetClasses.sheetTable}>
        <thead>
          <tr>
            <th className={sheetClasses.sheetFit}>{tl("no")}</th>
            <th>{tl("product")}</th>
            <th className={sheetClasses.sheetFit}>{tl("unit")}</th>
            <th className={sheetClasses.sheetFit}>{tl("quantity")}</th>
            {form.priced && <th className={sheetClasses.sheetFit}>{tl("price")}</th>}
            {form.priced && <th className={sheetClasses.sheetFit}>{tl("amount")}</th>}
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => (
            <tr key={line.id}>
              <td className={sheetClasses.sheetNumber}>{line.lineNo}</td>
              <td>{line.productName}</td>
              <td>{line.unitName}</td>
              <td className={sheetClasses.sheetNumber}>{formatQuantity(line.quantity)}</td>
              {form.priced && <td className={sheetClasses.sheetNumber}>{formatPrice(line.price)}</td>}
              {form.priced && <td className={sheetClasses.sheetNumber}>{formatMoney(line.amount)}</td>}
            </tr>
          ))}
          {form.priced && (
            <tr className={sheetClasses.sheetStrong}>
              <td colSpan={5} className={sheetClasses.sheetNumber}>
                {tl("total")}
              </td>
              <td className={sheetClasses.sheetNumber}>{total}</td>
            </tr>
          )}
        </tbody>
      </table>

      <div>
        {form.priced
          ? t("countWithTotal", { count: lines.length, total, currency })
          : t("count", { count: lines.length })}
      </div>
      {words && (
        <div>
          {t("inWords")}: {words}
        </div>
      )}

      <SheetSigns signers={signers} />
    </Sheet>
  );
}
