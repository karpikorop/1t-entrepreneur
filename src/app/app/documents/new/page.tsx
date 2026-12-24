import { notFound } from "next/navigation";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { BackLink } from "@/components/BackLink";
import { withOrganization } from "@/db";
import { formConfig, isFormDocumentType } from "@/lib/document-form";
import { documentHref, documentSections, safeBackHref } from "@/lib/document-sections";
import { paramValue } from "@/lib/list-params";
import { requireOrganization } from "@/lib/session";
import { documentFormOptions, newDocumentValues } from "@/server/document-form";
import { PostingError } from "@/server/posting/errors";
import { requireTimeZone } from "../../queries";
import { DocumentForm } from "../form/DocumentForm";

export default async function NewDocumentPage({ searchParams }: PageProps<"/app/documents/new">) {
  const { organizationId } = await requireOrganization();
  const [query, timeZone] = await Promise.all([searchParams, requireTimeZone(organizationId)]);

  const type = paramValue(query, "type");
  if (!type || !isFormDocumentType(type)) notFound();

  const base = z.uuid().safeParse(paramValue(query, "base"));
  const baseId = base.success ? base.data : null;
  if (formConfig(type).basedOnly && !baseId) notFound();

  const back = safeBackHref(paramValue(query, "back"));

  const data = await withOrganization(organizationId, async (tx) => ({
    options: await documentFormOptions(tx),
    ...(await newDocumentValues(tx, type, baseId, timeZone)),
  })).catch((error: unknown) => {
    if (error instanceof PostingError) notFound();
    throw error;
  });

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5">
      <BackLink back={back} />
      {/* The page keeps its state between visits. A new key makes every visit start from the server data. */}
      <DocumentForm
        key={randomUUID()}
        type={type}
        saved={null}
        initialValues={data.values}
        options={data.options}
        base={data.base}
        back={back}
        cancelHref={baseId ? documentHref(baseId, back) : (back ?? documentSections.all.href)}
      />
    </div>
  );
}
