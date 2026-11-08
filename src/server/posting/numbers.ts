/**
 * Next document number after `last`: the number at the end grows by 1, the prefix and leading zeros stay.
 * "ТД00001234" → "ТД00001235", "9" → "10", no documents yet → "1".
 */
export function nextDocumentNumber(last: string | null): string {
  if (!last) return "1";
  const match = /^(.*?)(\d+)$/.exec(last);
  if (!match) return `${last}1`;
  const [, prefix, digits] = match;
  const next = (BigInt(digits) + BigInt(1)).toString();
  return prefix + next.padStart(digits.length, "0");
}
