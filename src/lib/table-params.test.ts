import { describe, expect, it } from "vitest";
import { buildCatalogHref, rangeValue, readCatalogFilter, readList, readRange } from "./table-params";

describe("catalog filter in the URL", () => {
  it("reads what it wrote, and skips empty and foreign parameters", () => {
    const filter = {
      query: "вал",
      showArchived: true,
      page: 3,
      sort: { accessor: "name", desc: true },
      filters: { creditDays: "10..", kind: "person,organization" },
    };
    const href = buildCatalogHref("/list?tab=units", filter);
    const params = Object.fromEntries(new URLSearchParams(href.split("?")[1]));

    expect(params).toMatchObject({ tab: "units", sort: "-name", page: "3" });
    expect(readCatalogFilter(params)).toEqual(filter);

    const empty = { query: null, showArchived: false, page: 1, sort: null, filters: {} };
    expect(readCatalogFilter({ "f.name": " ", archived: "0", other: "x" })).toEqual(empty);
    expect(buildCatalogHref("/list", empty)).toBe("/list");
  });

  it("writes and reads a number range, and drops text that is not a number", () => {
    expect(rangeValue("10,5", " 20 ")).toBe("10.5..20");
    expect(rangeValue("", "20")).toBe("..20");
    expect(rangeValue("abc", "")).toBeNull();

    expect(readRange("10.5..20")).toEqual({ from: "10.5", to: "20" });
    expect(readRange("10..")).toEqual({ from: "10", to: "" });
    expect(readRange("x..-5")).toEqual({ from: "", to: "" });

    expect(readList("a,,b")).toEqual(["a", "b"]);
  });
});
