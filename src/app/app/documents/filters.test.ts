import { describe, expect, it } from "vitest";
import { documentSections } from "@/lib/document-sections";
import { documentListHref, parseDocumentFilter } from "./filters";

const today = "2026-11-08";
const counterparty = "6f1c2b9e-3d4a-4f5b-8c7d-1e2f3a4b5c6d";

describe("parseDocumentFilter", () => {
  it("uses defaults for an empty or wrong URL", () => {
    const defaults = {
      types: [...documentSections.all.types],
      period: { from: "2026-11-01", to: "2026-11-30" },
      counterpartyId: null,
      warehouseId: null,
      status: null,
      showDeleted: false,
      query: null,
      page: 1,
    };

    expect(parseDocumentFilter({}, documentSections.all, today)).toEqual(defaults);
    expect(
      parseDocumentFilter(
        { page: "abc", types: "xxx", from: "2026-02-30", to: "2026-03-01", status: "bad", counterparty: "1", q: " " },
        documentSections.all,
        today,
      ),
    ).toEqual(defaults);
  });

  it("reads every filter, and ignores the ones the section does not have", () => {
    const params = {
      types: "sale,purchase,sale",
      from: "2026-11-30",
      to: "2026-11-01",
      counterparty,
      warehouse: counterparty,
      status: "draft",
      deleted: "1",
      q: " 52 ",
      page: ["3", "4"],
    };

    expect(parseDocumentFilter(params, documentSections.all, today)).toEqual({
      types: ["sale", "purchase"],
      period: { from: "2026-11-01", to: "2026-11-30" },
      counterpartyId: counterparty,
      warehouseId: counterparty,
      status: "draft",
      showDeleted: true,
      query: "52",
      page: 3,
    });

    const stock = parseDocumentFilter(params, documentSections.stock, today);
    expect([stock.types, stock.counterpartyId, stock.warehouseId]).toEqual([
      ["transfer", "write_off", "surplus", "opening_stock"],
      null,
      counterparty,
    ]);
    expect(parseDocumentFilter({ ...params, period: "all" }, documentSections.cash, today)).toMatchObject({
      period: null,
      warehouseId: null,
    });
  });

  it("builds a URL that reads back to the same filter", () => {
    const filter = parseDocumentFilter(
      { types: "sale", period: "all", counterparty, q: "%", page: "2" },
      documentSections.all,
      today,
    );
    const href = documentListHref(documentSections.all, filter);

    expect(href).toBe(`/app/documents?types=sale&period=all&counterparty=${counterparty}&q=%25&page=2`);
    const params = Object.fromEntries(new URL(href, "http://localhost").searchParams);
    expect(parseDocumentFilter(params, documentSections.all, today)).toEqual(filter);
  });
});
