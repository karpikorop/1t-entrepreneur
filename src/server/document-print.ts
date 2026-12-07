import { eq } from "drizzle-orm";
import type { Tx } from "@/db";
import { counterparties } from "@/db/schema";
import type { PrintParty } from "@/lib/document-print";

/** The counterparty as a side of a printed document, under its full name when it has one. */
export async function fetchCounterpartyParty(tx: Tx, counterpartyId: string): Promise<PrintParty | null> {
  const [row] = await tx
    .select({
      name: counterparties.name,
      fullName: counterparties.fullName,
      edrpou: counterparties.edrpou,
      ipn: counterparties.ipn,
      address: counterparties.address,
      phone: counterparties.phone,
      bankDetails: counterparties.bankDetails,
    })
    .from(counterparties)
    .where(eq(counterparties.id, counterpartyId));
  if (!row) {
    return null;
  }

  const { fullName, ...party } = row;
  return { ...party, name: fullName || party.name };
}
