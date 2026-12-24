import { expect, it, vi } from "vitest";
import { createPostedDocument, getDay } from "@/test/ledgers";
import { createTestOrganization } from "@/test/organization";
import DocumentPage from "./page";

const session = vi.hoisted(() => ({ organizationId: "" }));

vi.mock("@/lib/session", () => ({ requireOrganization: async () => session }));

/** More pages than connections in the pool: a page that needs two connections at once blocks all of them. */
const PARALLEL_PAGES = 10;

it("loads many document pages at the same time", { timeout: 15_000 }, async () => {
  const organization = await createTestOrganization();
  session.organizationId = organization.id;

  const id = await organization.run((tx) =>
    createPostedDocument(tx, {
      type: "purchase",
      date: getDay(1),
      counterpartyId: organization.supplierId,
      warehouseId: organization.warehouseId,
      lines: [{ productId: organization.productId, quantity: "1", price: "1" }],
    }),
  );

  const pages = await Promise.all(
    Array.from({ length: PARALLEL_PAGES }, () =>
      DocumentPage({ params: Promise.resolve({ id }), searchParams: Promise.resolve({}) }),
    ),
  );
  expect(pages).toHaveLength(PARALLEL_PAGES);
});
