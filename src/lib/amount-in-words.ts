import { toCardinal } from "n2words/uk-UA";
import { type NumericValue, toMoney } from "./money";

/** The word after 1, after 2-4 and after 5 or more. */
type WordForms = readonly [one: string, few: string, many: string];

interface CurrencyWords {
  major: WordForms;
  minor: WordForms;
  gender: "masculine" | "feminine";
}

const currencyWords: Record<string, CurrencyWords> = {
  UAH: { major: ["гривня", "гривні", "гривень"], minor: ["копійка", "копійки", "копійок"], gender: "feminine" },
  USD: { major: ["долар США", "долари США", "доларів США"], minor: ["цент", "центи", "центів"], gender: "masculine" },
};

/** The form of a word that Ukrainian uses after the given count. */
function pickWordForm(count: number, forms: WordForms): string {
  const lastTwo = count % 100;
  const last = count % 10;

  if (lastTwo >= 11 && lastTwo <= 19) {
    return forms[2];
  }
  if (last === 1) {
    return forms[0];
  }
  return last >= 2 && last <= 4 ? forms[1] : forms[2];
}

/**
 * The amount as a Ukrainian sentence, like "Одна гривня 50 копійок".
 * `null` for a currency without words.
 */
export function formatAmountInWords(amount: NumericValue, currencyCode: string): string | null {
  const words = currencyWords[currencyCode];
  if (!words) {
    return null;
  }

  const [major, minor] = toMoney(amount).split(".");
  /** The word follows the last three digits, so a big amount does not need a big number. */
  const majorWord = pickWordForm(Number(major.slice(-3)), words.major);
  const text = `${toCardinal(major, { gender: words.gender })} ${majorWord} ${minor} ${pickWordForm(Number(minor), words.minor)}`;

  return text.charAt(0).toLocaleUpperCase("uk") + text.slice(1);
}
