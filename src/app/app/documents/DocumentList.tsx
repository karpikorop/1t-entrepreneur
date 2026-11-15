import { Group, Stack, Text, Title } from "@mantine/core";
import { getTranslations } from "next-intl/server";
import { withOrganization } from "@/db";
import { localDate } from "@/lib/dates";
import { formConfig, isFormDocumentType } from "@/lib/document-form";
import { documentSections, type SectionKey } from "@/lib/document-sections";
import type { SearchParams } from "@/lib/list-params";
import { requireOrganization } from "@/lib/session";
import { documentFilterOptions, searchDocuments } from "@/server/document-list";
import { requireTimeZone } from "../queries";
import { CreateDocumentButton } from "./CreateDocumentButton";
import { DocumentListView } from "./DocumentListView";
import { documentListHref, parseDocumentFilter } from "./filters";

interface DocumentListProps {
  sectionKey: SectionKey;
  searchParams: Promise<SearchParams>;
}

/** The documents of one section: filters from the URL, one page of rows read on the server. */
export async function DocumentList({ sectionKey, searchParams }: DocumentListProps) {
  const { organizationId } = await requireOrganization();
  const section = documentSections[sectionKey];
  const [params, timeZone, t, tl] = await Promise.all([
    searchParams,
    requireTimeZone(organizationId),
    getTranslations("documents"),
    getTranslations("documentList"),
  ]);

  const today = localDate(new Date(), timeZone);
  const filter = parseDocumentFilter(params, section, today);
  const { rows, total, options } = await withOrganization(organizationId, async (tx) => ({
    ...(await searchDocuments(tx, filter, timeZone)),
    options: await documentFilterOptions(tx),
  }));

  const role = section.counterpartyRole;
  const counterparties = options.counterparties.filter(
    (counterparty) =>
      role === "any" ||
      (role === "customer" && counterparty.isCustomer) ||
      (role === "supplier" && counterparty.isSupplier),
  );

  return (
    <Stack>
      <Group justify="space-between">
        <Group gap="sm" align="baseline">
          <Title order={2}>{t(`sections.${section.key}`)}</Title>
          <Text c="dimmed">{tl("count", { count: total })}</Text>
        </Group>
        <CreateDocumentButton
          types={section.types.filter(isFormDocumentType).filter((type) => !formConfig(type).basedOnly)}
          back={documentListHref(section, filter)}
        />
      </Group>
      <DocumentListView
        sectionKey={section.key}
        filter={filter}
        today={today}
        rows={rows}
        total={total}
        counterparties={role ? counterparties.map(({ id, name }) => ({ id, name })) : []}
        warehouses={section.hasWarehouse ? options.warehouses : []}
      />
    </Stack>
  );
}
