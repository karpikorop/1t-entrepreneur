import { Stack } from "@mantine/core";
import { notFound } from "next/navigation";
import { z } from "zod";
import { BackLink } from "@/components/BackLink";
import { withOrganization } from "@/db";
import { localDate } from "@/lib/dates";
import { safeBackHref } from "@/lib/document-sections";
import { requireTenant } from "@/lib/session";
import { getDocumentView } from "@/server/document-view";
import { getOrganizationTimeZone } from "../../queries";
import { DocumentHeader } from "./DocumentHeader";
import { DocumentLines } from "./DocumentLines";
import { DocumentMovements } from "./DocumentMovements";
import { DocumentTabs } from "./DocumentTabs";
import { RelatedDocuments } from "./RelatedDocuments";

export default async function DocumentPage({ params, searchParams }: PageProps<"/app/documents/[id]">) {
  const { organizationId } = await requireTenant();
  const [{ id }, query, timeZone] = await Promise.all([params, searchParams, getOrganizationTimeZone(organizationId)]);

  if (!z.uuid().safeParse(id).success) notFound();
  const view = await withOrganization(organizationId, (tx) => getDocumentView(tx, id));
  if (!view) notFound();

  const back = safeBackHref(Array.isArray(query.back) ? query.back[0] : query.back);
  const { status } = view.document;

  return (
    <Stack>
      <BackLink back={back} />
      <DocumentHeader view={view} back={back} today={localDate(new Date(), timeZone)} />
      {view.lines.length > 0 && <DocumentLines lines={view.lines} />}
      <DocumentTabs
        related={<RelatedDocuments base={view.base} dependents={view.dependents} back={back} />}
        movements={status === "posted" ? <DocumentMovements movements={view.movements} back={back} /> : null}
      />
    </Stack>
  );
}
