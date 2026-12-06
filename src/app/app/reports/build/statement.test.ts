import { describe, expect, it } from "vitest";
import { createRunningRows, createStatement, getClosingBalance } from "./statement";

const moves = [
  { documentId: "a", amount: "10" },
  { documentId: "b", amount: "-4.5" },
  { documentId: "c", amount: "0.25" },
];

describe("statement", () => {
  it("puts each move in the plus or the minus column and keeps the running balance", () => {
    const statement = createStatement({
      opening: "2",
      moves,
      openingLabel: "start",
      closingLabel: "end",
      describe: (move) => ({ label: move.documentId, values: { note: "kept" } }),
    });

    expect(statement.before).toEqual([{ id: "opening", label: "start", values: { balance: "2" } }]);
    expect(statement.rows.map((row) => row.values)).toEqual([
      { note: "kept", income: "10", balance: "12" },
      { note: "kept", outcome: "4.5", balance: "7.5" },
      { note: "kept", income: "0.25", balance: "7.75" },
    ]);
    expect(statement.after).toEqual([{ id: "closing", label: "end", values: { balance: "7.75" } }]);
    expect(statement.sortable).toBe(false);
    expect(getClosingBalance("2", moves).toString()).toBe("7.75");
  });

  it("takes the row id from the document unless the report gives its own", () => {
    const rows = createRunningRows("0", moves.slice(0, 2), "closing", (move) =>
      move.documentId === "a" ? { label: "first", id: "own" } : { label: "second" },
    );

    expect(rows.map((row) => row.id)).toEqual(["own", "b"]);
    expect(rows[1].values).toEqual({ outcome: "4.5", closing: "5.5" });
  });
});
