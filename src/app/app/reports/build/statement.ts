import { documentHref } from "@/lib/document-sections";
import { type Decimal, toDecimal } from "@/lib/money";
import type { ReportColumn, ReportData, ReportRow } from "@/lib/report";

/** What one document changed, with its sign. */
export interface Move {
  documentId: string;
  amount: string;
}

/** What a report adds to a row of a move. Without an id the row takes the id of the document. */
export type MoveRow = Pick<ReportRow, "label"> & Partial<Pick<ReportRow, "id" | "values" | "expandable">>;

export const getClosingBalance = (opening: string, moves: Move[]): Decimal =>
  moves.reduce((sum, move) => sum.plus(move.amount), toDecimal(opening));

/**
 * One row per move. The change goes to the "income" or the "outcome" column,
 * and the balance after the move goes to the `balanceKey` column.
 */
export function createRunningRows<M extends Move>(
  opening: string,
  moves: M[],
  balanceKey: string,
  describe: (move: M) => MoveRow,
): ReportRow[] {
  let balance = toDecimal(opening);

  return moves.map((move) => {
    const amount = toDecimal(move.amount);
    balance = balance.plus(amount);
    const row = describe(move);

    return {
      id: move.documentId,
      href: documentHref(move.documentId, null),
      ...row,
      values: {
        ...row.values,
        [amount.isNegative() ? "outcome" : "income"]: amount.abs().toString(),
        [balanceKey]: balance.toString(),
      },
    };
  });
}

const BALANCE = "balance";

interface StatementTitles {
  income: string;
  outcome: string;
  balance: string;
}

export const createStatementColumns = (kind: "money" | "quantity", titles: StatementTitles): ReportColumn[] => [
  { key: "income", title: titles.income, kind, total: true },
  { key: "outcome", title: titles.outcome, kind, total: true },
  { key: BALANCE, title: titles.balance, kind },
];

interface StatementInput<M extends Move> {
  /** The balance before the period. */
  opening: string;
  /** The moves of the period in date order. */
  moves: M[];
  openingLabel: string;
  closingLabel: string;
  describe: (move: M) => MoveRow;
}

/**
 * A statement: the balance before the period, one row per move with the balance after it,
 * and the balance at the end. The rows keep the date order, so the user cannot sort them.
 */
export function createStatement<M extends Move>({
  opening,
  moves,
  openingLabel,
  closingLabel,
  describe,
}: StatementInput<M>): Pick<ReportData, "before" | "rows" | "after" | "sortable"> {
  const closing = getClosingBalance(opening, moves).toString();

  return {
    before: [{ id: "opening", label: openingLabel, values: { [BALANCE]: opening } }],
    rows: createRunningRows(opening, moves, BALANCE, describe),
    after: [{ id: "closing", label: closingLabel, values: { [BALANCE]: closing } }],
    /** Each balance is the balance after its row, so another order makes the balance column wrong. */
    sortable: false,
  };
}
