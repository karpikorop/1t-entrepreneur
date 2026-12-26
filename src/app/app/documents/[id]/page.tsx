import { notFound } from "next/navigation";
import { z } from "zod";
import { BackLink } from "@/components/BackLink";
import { ScreenOnly } from "@/components/print/ScreenOnly";
import { type Tx, withOrganization } from "@/db";
import { localDate } from "@/lib/dates";
import { getDocumentPrintForm } from "@/lib/document-print";
import { safeBackHref } from "@/lib/document-sections";
import { requireOrganization } from "@/lib/session";
import { fetchCounterpartyParty } from "@/server/document-print";
import { type DocumentView, getDocumentView } from "@/server/document-view";
import { fetchBaseCurrencyCode } from "@/server/reports";
import { getOrganizationName, getOrganizationSettings, requireTimeZone } from "../../queries";
import { DocumentHeader } from "./DocumentHeader";
import { DocumentLines } from "./DocumentLines";
import { DocumentMovements } from "./DocumentMovements";
import { type DocumentPrint, DocumentPrintSheet } from "./DocumentPrintSheet";
import { DocumentTabs } from "./DocumentTabs";
import { RelatedDocuments } from "./RelatedDocuments";

interface PrintOrganization {
  name: string | null;
  settings: Awaited<ReturnType<typeof getOrganizationSettings>>;
}

/**
 * What the printed sheet of the document needs. `null` when the document cannot be printed.
 * A query outside `tx` would wait for a second connection and can block the whole pool.
 */
async function loadDocumentPrint(
  tx: Tx,
  { name: organizationName, settings }: PrintOrganization,
  view: DocumentView,
): Promise<DocumentPrint | null> {
  const form = getDocumentPrintForm(view.document);
  if (!form || !settings) {
    return null;
  }

  const { counterpartyId } = view.document;
  const [counterparty, currency] = await Promise.all([
    counterpartyId ? fetchCounterpartyParty(tx, counterpartyId) : null,
    fetchBaseCurrencyCode(tx),
  ]);

  return {
    form,
    firm: {
      name: settings.legalName ?? organizationName ?? "",
      edrpou: settings.edrpou,
      ipn: settings.ipn,
      address: settings.address,
      phone: settings.phone,
      bankDetails: settings.bankDetails,
    },
    counterparty,
    currency,
    timeZone: settings.timeZone,
  };
}

export default async function DocumentPage({ params, searchParams }: PageProps<"/app/documents/[id]">) {
  const { organizationId } = await requireOrganization();
  const [{ id }, query, timeZone, settings, name] = await Promise.all([
    params,
    searchParams,
    requireTimeZone(organizationId),
    getOrganizationSettings(organizationId),
    getOrganizationName(organizationId),
  ]);

  if (!z.uuid().safeParse(id).success) notFound();
  const loaded = await withOrganization(organizationId, async (tx) => {
    const view = await getDocumentView(tx, id);
    return view && { view, print: await loadDocumentPrint(tx, { name, settings }, view) };
  });
  if (!loaded) {
    notFound();
  }

  const { view, print } = loaded;
  /** A document with a sheet of its own is not printed as it is on the screen. */
  const Page = print ? ScreenOnly : "div";
  const back = safeBackHref(Array.isArray(query.back) ? query.back[0] : query.back);

  return (
    <>
      <Page className="mx-auto flex max-w-5xl flex-col gap-5">
        <BackLink back={back} />
        <DocumentHeader view={view} back={back} today={localDate(new Date(), timeZone)} />
        {view.lines.length > 0 && <DocumentLines lines={view.lines} />}
        <DocumentTabs
          relatedCount={(view.base ? 1 : 0) + view.dependents.length}
          related={<RelatedDocuments base={view.base} dependents={view.dependents} back={back} />}
          movements={view.movements && <DocumentMovements movements={view.movements} back={back} />}
        />
      </Page>
      {print && <DocumentPrintSheet view={view} print={print} />}
    </>
  );
}
