import { notFound, redirect } from "next/navigation";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { BackLink } from "@/components/BackLink";
import { withOrganization } from "@/db";
import { documentHref, safeBackHref } from "@/lib/document-sections";
import { paramValue } from "@/lib/list-params";
import { requireOrganization } from "@/lib/session";
import { documentFormOptions, editDocumentValues } from "@/server/document-form";
import { requireTimeZone } from "../../../queries";
import { DocumentForm } from "../../form/DocumentForm";

export default async function EditDocumentPage({ params, searchParams }: PageProps<"/app/documents/[id]/edit">) {
  const { organizationId } = await requireOrganization();
  const [{ id }, query, timeZone] = await Promise.all([params, searchParams, requireTimeZone(organizationId)]);

  if (!z.uuid().safeParse(id).success) {
    notFound();
  }

  const { document, options } = await withOrganization(organizationId, async (tx) => ({
    document: await editDocumentValues(tx, id, timeZone),
    options: await documentFormOptions(tx),
  }));
  if (!document) notFound();

  const back = safeBackHref(paramValue(query, "back"));
  const viewHref = documentHref(id, back);
  if (document.status === "deleted") redirect(viewHref);

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5">
      <BackLink back={back} />
      {/* The page keeps its state between visits. A new key makes every visit start from the server data. */}
      <DocumentForm
        key={randomUUID()}
        type={document.type}
        saved={{ id, number: document.number, status: document.status }}
        initialValues={document.values}
        options={options}
        base={document.base}
        back={back}
        cancelHref={viewHref}
      />
    </div>
  );
}
