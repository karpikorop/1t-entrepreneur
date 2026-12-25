import { describe, expect, it } from "vitest";
import { checkCellEdit } from "./cell-edit";

const number = { saved: "10.0000", isSaving: false, isNumber: true, isRequired: true };
const text = { saved: "вал", isSaving: false, isNumber: false, isRequired: false };

describe("checkCellEdit", () => {
  it("ignores Escape and a value that did not change", () => {
    expect(checkCellEdit({ ...number, text: null })).toEqual({ kind: "ignore" });
    expect(checkCellEdit({ ...number, text: "10" })).toEqual({ kind: "ignore" });
    expect(checkCellEdit({ ...text, text: " вал " })).toEqual({ kind: "ignore" });
    expect(checkCellEdit({ ...number, saved: null, text: " " })).toEqual({ kind: "ignore" });
  });

  it("saves a changed value, and the old value while another one is on its way", () => {
    expect(checkCellEdit({ ...number, text: "12,5" })).toEqual({ kind: "save", value: "12.5" });
    expect(checkCellEdit({ ...text, text: "" })).toEqual({ kind: "save", value: "" });
    expect(checkCellEdit({ ...number, text: "10", isSaving: true })).toEqual({ kind: "save", value: "10" });
  });

  it("rejects a value that is not a number, and an empty value of a required cell", () => {
    expect(checkCellEdit({ ...number, text: "abc" })).toEqual({ kind: "reject", error: "invalidNumber" });
    expect(checkCellEdit({ ...number, text: "" })).toEqual({ kind: "reject", error: "required" });
    expect(checkCellEdit({ ...text, isRequired: true, text: " " })).toEqual({ kind: "reject", error: "required" });
  });
});
