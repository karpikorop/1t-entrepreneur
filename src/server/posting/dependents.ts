import { and, eq, ne } from "drizzle-orm";
import type { Tx } from "@/db";
import { documents } from "@/db/schema";
import { PostingError } from "./errors";
import type { PostingDocument } from "./movements";
import { isBefore, pointOf } from "./points";

export type DependentDocument = Pick<PostingDocument, "id" | "date" | "seq" | "counterpartyId">;

/**
 * Posted documents based on this one that would break after the change:
 * the base stops being posted, moves to their moment or later, or gets another counterparty.
 */
export function brokenDependents(
  document: Pick<PostingDocument, "id" | "date" | "seq" | "counterpartyId">,
  posted: boolean,
  dependents: DependentDocument[],
): string[] {
  return dependents
    .filter(
      (dependent) =>
        !posted ||
        !isBefore(pointOf(document), pointOf(dependent)) ||
        dependent.counterpartyId !== document.counterpartyId,
    )
    .map((dependent) => dependent.id);
}

/** Fails when posted payments or returns based on this document would no longer match it. */
export async function assertDependentsKept(tx: Tx, document: PostingDocument, posted: boolean): Promise<void> {
  const dependents = await tx
    .select({ id: documents.id, date: documents.date, seq: documents.seq, counterpartyId: documents.counterpartyId })
    .from(documents)
    .where(
      and(eq(documents.baseDocumentId, document.id), eq(documents.status, "posted"), ne(documents.id, document.id)),
    );

  const dependentIds = brokenDependents(document, posted, dependents);
  if (dependentIds.length === 0) return;

  throw new PostingError("HAS_DEPENDENT_DOCUMENTS", { documentId: document.id, dependentIds });
}
