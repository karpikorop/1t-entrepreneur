import { expect, test } from "vitest";
import { formatAmountInWords } from "./amount-in-words";

test("writes an amount in words with the right word forms", () => {
  expect(formatAmountInWords("1200.5", "USD")).toBe("Одна тисяча двісті доларів США 50 центів");
  expect(formatAmountInWords("1", "USD")).toBe("Один долар США 00 центів");
  expect(formatAmountInWords("22.01", "USD")).toBe("Двадцять два долари США 01 цент");
  expect(formatAmountInWords("0.03", "USD")).toBe("Нуль доларів США 03 центи");
  expect(formatAmountInWords("1000011", "USD")).toBe("Один мільйон одинадцять доларів США 00 центів");

  expect(formatAmountInWords("21.22", "UAH")).toBe("Двадцять одна гривня 22 копійки");
  expect(formatAmountInWords("2.115", "UAH")).toBe("Дві гривні 12 копійок");

  expect(formatAmountInWords("5", "EUR")).toBeNull();
});
