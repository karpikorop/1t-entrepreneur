import { describe, expect, it } from "vitest";
import { buildRowsHref, readRowsRequest, type RowsRequest } from "./table-query";

const request: RowsRequest = {
  startRow: 100,
  endRow: 200,
  sortModel: [{ colId: "name", sort: "desc" }],
  filterModel: {
    name: { type: "contains", filter: "вал & 5%" },
    price: { type: "inRange", filter: 10.5, filterTo: 20 },
    kind: { operator: "OR", conditions: [{ type: "person" }, { type: "organization" }] },
  },
};

const readHref = (href: string) => readRowsRequest(new URL(href, "http://localhost").searchParams);

describe("rows request in the URL", () => {
  it("reads what it wrote, next to other parameters", () => {
    expect(readHref(buildRowsHref("/list", request))).toEqual(request);

    const href = buildRowsHref("/list?q=a", request);
    expect(new URL(href, "http://localhost").searchParams.get("q")).toBe("a");
    expect(readHref(href)).toEqual(request);
  });

  it("refuses a missing, broken or too large request", () => {
    expect(readHref("/list")).toBeNull();
    expect(readHref("/list?rows={")).toBeNull();
    expect(readHref(buildRowsHref("/list", { ...request, endRow: 100 }))).toBeNull();
    expect(readHref(buildRowsHref("/list", { ...request, endRow: 100_000 }))).toBeNull();
  });
});
