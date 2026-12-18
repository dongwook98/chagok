import { describe, expect, it } from "vitest";

import { formatWonDigits, parseWon } from "./money";

describe("parseWon", () => {
  it.each([
    ["12,000", 12000],
    [" 1 234 ", 1234],
    ["0", 0],
    ["9999999999", 9_999_999_999],
  ])("%s는 %s원이에요", (text, expected) => {
    expect(parseWon(text)).toBe(expected);
  });

  it.each(["", " ", "1.5", "-1", "12원", "abc", "10000000000", "99999999999999999999"])(
    "%s는 null이에요",
    (text) => {
      expect(parseWon(text)).toBeNull();
    },
  );
});

describe("formatWonDigits", () => {
  it.each([
    ["", ""],
    ["0", "0"],
    ["999", "999"],
    ["1000", "1,000"],
    ["1234000", "1,234,000"],
    ["9999999999", "9,999,999,999"],
    ["007", "7"],
  ])("%s → %s", (digits, expected) => {
    expect(formatWonDigits(digits)).toBe(expected);
  });
});
