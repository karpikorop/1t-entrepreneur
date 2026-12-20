"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { type Tx, withOrganization } from "@/db";
import { formConfig, isFormDocumentType, requiredValueKeys } from "@/lib/document-form";
import { toDecimal } from "@/lib/money";
import { requireOrganization } from "@/lib/session";
import { type DocumentActionError, describePostingError } from "@/server/document-errors";
import { type ProductOption, type ProductSearch, searchProducts } from "@/server/document-form";
import { deleteDocument, type DocumentInput, documentInput, saveDocument } from "@/server/documents";
import { PostingError } from "@/server/posting/errors";
import { postDocument, unpostDocument } from "@/server/posting/service";
import { getTimeZone } from "@/server/settings";

export type DocumentActionResult = { ok: true; id: string } | { ok: false; error: DocumentActionError };

const documentId = z.uuid();

/** Runs a change of documents. A posting error comes back as a result, so the page can show it. */
async function change(run: (tx: Tx, userId: string) => Promise<string>): Promise<DocumentActionResult> {
  const { organizationId, user } = await requireOrganization();

  try {
    const id = await withOrganization(organizationId, (tx) => run(tx, user.id));
    refresh();
    return { ok: true, id };
  } catch (error) {
    if (!(error instanceof PostingError)) {
      throw error;
    }
    return { ok: false, error: await withOrganization(organizationId, (tx) => describePostingError(tx, error)) };
  }
}

/** The first value that the document type needs and the input does not have. */
function invalidField(input: z.output<typeof documentInput>): string | null {
  if (!isFormDocumentType(input.type)) return "type";

  const missing = requiredValueKeys(input.type).find((key) => !input[key]);
  if (missing) return missing;

  if (input.targetWarehouseId && input.targetWarehouseId === input.warehouseId) {
    return "targetWarehouseId";
  }

  if (!requiredValueKeys(input.type).includes("total")) {
    return null;
  }

  const total = toDecimal(input.total ?? "0");
  const isValid = formConfig(input.type).sign ? !total.isZero() : total.gt(0);
  return isValid ? null : "total";
}

export async function saveDocumentAction(
  input: DocumentInput,
  options: { documentId?: string; post?: boolean } = {},
): Promise<DocumentActionResult> {
  return change(async (tx, userId) => {
    const parsed = documentInput.safeParse(input);
    const field = parsed.success ? invalidField(parsed.data) : String(parsed.error.issues[0]?.path[0] ?? "");

    if (field != null) {
      throw new PostingError("INVALID_DOCUMENT", { field });
    }

    const saved = await saveDocument(tx, input, {
      documentId: options.documentId ? documentId.parse(options.documentId) : undefined,
      post: options.post === true,
      userId,
    });
    return saved.id;
  });
}

export async function postDocumentAction(id: string): Promise<DocumentActionResult> {
  return change(async (tx) => {
    await postDocument(tx, documentId.parse(id));
    return id;
  });
}

export async function unpostDocumentAction(id: string): Promise<DocumentActionResult> {
  return change(async (tx) => {
    await unpostDocument(tx, documentId.parse(id));
    return id;
  });
}

export async function deleteDocumentAction(id: string): Promise<DocumentActionResult> {
  return change(async (tx) => {
    await deleteDocument(tx, documentId.parse(id));
    return id;
  });
}

const productSearch = z.object({
  query: z.string().trim().min(1),
  warehouseId: z.uuid().nullable(),
  priceCategoryId: z.uuid().nullable(),
  date: z.coerce.date().nullable(),
  documentId: z.uuid().nullable(),
});

export async function searchProductsAction(search: ProductSearch): Promise<ProductOption[]> {
  const { organizationId } = await requireOrganization();

  const parsed = productSearch.safeParse(search);
  if (!parsed.success) {
    return [];
  }

  return withOrganization(organizationId, async (tx) => searchProducts(tx, parsed.data, await getTimeZone(tx)));
}
