import { count } from "drizzle-orm";
import { expect, it } from "vitest";
import { withOrganization } from "@/db";
import { documents } from "@/db/schema";
import { expectValidLedgers } from "@/test/ledgers";
import { insertOrganization } from "@/test/organization";
import { createCatalog } from "./catalog";
import { DocumentSeeder } from "./documents";

it("seeds three months of documents that pass every ledger check", { timeout: 300_000 }, async () => {
  const organizationId = await insertOrganization();

  await withOrganization(organizationId, async (tx) => {
    await new DocumentSeeder(tx, await createCatalog(tx)).run();

    const [{ value: documentCount }] = await tx.select({ value: count() }).from(documents);
    expect(documentCount).toBeGreaterThan(100);

    await expectValidLedgers(tx);
  });
});
