import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { cn, FONT_SIZE_TOKENS } from "./cn";

describe("cn", () => {
  it("충돌하는 Tailwind 클래스는 뒤의 것이 이겨요", () => {
    expect(cn("p-2", "p-4")).toBe("p-4");
    expect(cn("a", undefined, "c")).toBe("a c");
  });

  it("타입 스케일 클래스와 글자 색 클래스를 둘 다 남겨요", () => {
    expect(cn("text-primary-foreground", "text-body-strong")).toBe(
      "text-primary-foreground text-body-strong",
    );
    expect(cn("text-text-sub", "text-label")).toBe("text-text-sub text-label");
    expect(cn("text-body", "text-caption")).toBe("text-caption");
  });

  it("globals.css의 타입 스케일과 목록이 같아요", () => {
    const css = readFileSync(resolve(__dirname, "../../app/globals.css"), "utf8");
    const sizes = new Set(
      [...css.matchAll(/--text-([a-z0-9-]+):/g)]
        .map((m) => m[1])
        .filter((name): name is string => !!name && !/--/.test(name))
        .filter((name) => css.includes(`--text-${name}--line-height`)),
    );
    expect([...sizes].sort()).toEqual([...FONT_SIZE_TOKENS].sort());
  });
});
