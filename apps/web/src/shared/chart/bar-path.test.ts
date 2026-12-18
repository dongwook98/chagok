import { describe, expect, it } from "vitest";

import { BAR_RADIUS, barPath } from "./bar-path";

describe("barPath", () => {
  it("높이가 0이면 그리지 않아요", () => {
    expect(barPath(0, 100, 20, 0)).toBe("");
    expect(barPath(0, 100, 0, 30)).toBe("");
  });
  it("상단 두 모서리만 둥글어요", () => {
    const path = barPath(10, 20, 30, 80);
    expect(path).toContain(`A${BAR_RADIUS},${BAR_RADIUS} 0 0 1 ${10 + BAR_RADIUS},20`);
    expect(path.startsWith("M10,100")).toBe(true);
  });
  it("작은 막대는 반지름이 높이를 넘지 않아요", () => {
    expect(barPath(0, 97, 30, 3)).toContain("A3,3");
  });
});
