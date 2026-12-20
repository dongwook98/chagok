import { describe, expect, it } from "vitest";

import { parseTrustProxy } from "./trust-proxy";

describe("parseTrustProxy", () => {
  it.each([
    [undefined, undefined],
    ["", undefined],
    ["false", undefined],
    ["0", undefined],
    ["true", true],
    ["TRUE", true],
    ["1", 1],
    ["2", 2],
    ["loopback", "loopback"],
    [" 10.0.0.0/8 ", "10.0.0.0/8"],
  ])("%s → %s", (input, expected) => {
    expect(parseTrustProxy(input)).toBe(expected);
  });
});
