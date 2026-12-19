import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { contrastRatio } from "@/shared/lib";

import { DARK_TOKENS, LIGHT_TOKENS } from "./tokens";

const css = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf8");

function parseVars(block: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of block.matchAll(/--([a-z-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)) {
    const [, name, hex] = m;
    if (name && hex) out[name] = hex.toUpperCase();
  }
  return out;
}

function token(vars: Record<string, string>, name: string): string {
  const value = vars[name];
  if (!value) throw new Error(`--${name} 토큰이 없어요`);
  return value;
}

function blockAfter(selector: string): string {
  const start = css.indexOf(selector);
  if (start < 0) throw new Error(`${selector} 블록을 찾을 수 없어요`);
  const open = css.indexOf("{", start);
  let depth = 0;
  for (let i = open; i < css.length; i++) {
    if (css[i] === "{") depth++;
    if (css[i] === "}" && --depth === 0) return css.slice(open + 1, i);
  }
  throw new Error(`${selector} 블록이 닫히지 않았어요`);
}

const light = parseVars(blockAfter(":root {"));
const dark = parseVars(blockAfter(".dark {"));
const darkMedia = parseVars(blockAfter(":root:not(.light) {"));

const TEXT_ON_BG = ["text", "text-sub", "primary", "expense", "warning", "danger"];

describe.each([
  ["light", light, LIGHT_TOKENS],
  ["dark", dark, DARK_TOKENS],
])("%s 토큰", (_name, vars, mirror) => {
  it("tokens.ts와 globals.css 값이 같아요", () => {
    const expected = Object.fromEntries(
      Object.entries(mirror).map(([k, v]) => [k, v.toUpperCase()]),
    );
    expect(vars).toEqual(expected);
  });

  it.each(TEXT_ON_BG)("%s는 surface·background 위에서 4.5:1 이상이에요", (name) => {
    expect(contrastRatio(token(vars, name), token(vars, "surface"))).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(token(vars, name), token(vars, "background"))).toBeGreaterThanOrEqual(4.5);
  });

  it("text-sub는 surface-sunken 위에서 4.5:1 이상이에요 (칩·세그먼트·배지)", () => {
    expect(
      contrastRatio(token(vars, "text-sub"), token(vars, "surface-sunken")),
    ).toBeGreaterThanOrEqual(4.5);
  });

  it("primary는 primary-tint 위에서 4.5:1 이상이에요 (선택 상태)", () => {
    expect(
      contrastRatio(token(vars, "primary"), token(vars, "primary-tint")),
    ).toBeGreaterThanOrEqual(4.5);
  });

  it("primary-foreground는 primary 위에서 4.5:1 이상이에요", () => {
    expect(
      contrastRatio(token(vars, "primary-foreground"), token(vars, "primary")),
    ).toBeGreaterThanOrEqual(4.5);
  });
});

it("prefers-color-scheme 다크 블록이 .dark와 같아요", () => {
  expect(darkMedia).toEqual(dark);
});
