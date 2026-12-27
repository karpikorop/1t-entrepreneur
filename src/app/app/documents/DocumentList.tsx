import { withOrganization } from "@/db";
import { localDate } from "@/lib/dates";
import { documentSections, type SectionKey } from "@/lib/document-sections";
import type { SearchParams } from "@/lib/list-params";
import { requireOrganization } from "@/lib/session";
import { documentFilterOptions } from "@/server/document-list";
import { requireTimeZone } from "../queries";
import { DocumentListView } from "./DocumentListView";
import { parseDocumentFilter } from "./filters";

interface DocumentListProps {
  sectionKey: SectionKey;
  searchParams: Promise<SearchParams>;
}

/** The documents of one section, with filters from the URL. */
export async function DocumentList({ sectionKey, searchParams }: DocumentListProps) {
  const { organizationId } = await requireOrganization();
  const section = documentSections[sectionKey];
  const [params, timeZone] = await Promise.all([searchParams, requireTimeZone(organizationId)]);

  const today = localDate(new Date(), timeZone);
  const filter = parseDocumentFilter(params, section, today);
  const options = await withOrganization(organizationId, documentFilterOptions);

  const role = section.counterpartyRole;
  const counterparties = options.counterparties.filter(
    (counterparty) =>
      role === "any" ||
      (role === "customer" && counterparty.isCustomer) ||
      (role === "supplier" && counterparty.isSupplier),
  );

  return (
    <DocumentListView
      sectionKey={section.key}
      filter={filter}
      today={today}
      counterparties={role ? counterparties.map(({ id, name }) => ({ id, name })) : []}
      warehouses={section.hasWarehouse ? options.warehouses : []}
    />
  );
}
