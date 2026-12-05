import { describe, expect, it } from "vitest";
import { rangeValue, readList, readRange, readTableState, sortValue } from "./table-params";

describe("table state in the URL", () => {
  it("reads the sort and the filters, and skips empty and foreign parameters", () => {
    expect(readTableState({ sort: "-name", "f.name": " вал ", "f.comment": "", q: "x", page: "2" })).toEqual({
      sort: { accessor: "name", desc: true },
      filters: { name: "вал" },
    });
    expect(readTableState({})).toEqual({ sort: null, filters: {} });

    expect(sortValue({ accessor: "name", desc: false })).toBe("name");
    expect(sortValue({ accessor: "name", desc: true })).toBe("-name");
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
