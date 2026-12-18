import { describe, expect, it } from "vitest";

import { cn } from "./cn";

describe("cn", () => {
  it("충돌하는 Tailwind 클래스는 뒤의 것이 이겨요", () => {
    expect(cn("p-2", "p-4")).toBe("p-4");
    expect(cn("a", undefined, "c")).toBe("a c");
  });
});
