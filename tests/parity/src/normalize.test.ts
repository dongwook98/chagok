import { describe, expect, it } from "vitest";

import { canonicalSeedId, createNormalizer } from "./normalize";

describe("canonicalSeedId", () => {
  it("api 시드 접두사와 운영 기록 자릿수 맞춤을 걷어내요", () => {
    expect(canonicalSeedId("demo_sl_12")).toBe("sl_12");
    expect(canonicalSeedId("demo_a_00012")).toBe("a_12");
    expect(canonicalSeedId("a_134")).toBe("a_134");
    expect(canonicalSeedId("demo_c_3")).toBe("c_3");
  });
});

describe("createNormalizer", () => {
  const seed = new Set(["sl_1", "c_1", "a_1"]);

  it("시드 id는 두 서버 표기를 같게 맞춰요", () => {
    const { normalize } = createNormalizer(seed);
    expect(normalize({ id: "demo_sl_1", categoryId: "demo_c_1" })).toEqual(
      normalize({ id: "sl_1", categoryId: "c_1" }),
    );
  });

  it("새 id는 처음 나온 순서대로 번호를 붙이고, 같은 id는 같은 번호예요", () => {
    const mock = createNormalizer(seed);
    const api = createNormalizer(seed);
    const fromMock = mock.normalize({
      items: [{ id: "sl_70" }, { id: "sl_71" }, { refId: "sl_70" }],
    });
    const fromApi = api.normalize({ items: [{ id: "cabc" }, { id: "cdef" }, { refId: "cabc" }] });
    expect(fromApi).toEqual(fromMock);
    expect(fromMock).toEqual({ items: [{ id: "<id:1>" }, { id: "<id:2>" }, { refId: "<id:1>" }] });
  });

  it("다른 새 id를 같은 것으로 돌려주면 번호가 달라서 드러나요", () => {
    const mock = createNormalizer(seed).normalize([{ id: "sl_70" }, { refId: "sl_70" }]);
    const api = createNormalizer(seed).normalize([{ id: "cabc" }, { refId: "cdef" }]);
    expect(api).not.toEqual(mock);
  });

  it("날짜 refId는 그대로 두고 시각·커서만 바꿔요", () => {
    const { normalize } = createNormalizer(seed);
    expect(
      normalize({
        refId: "2026-12-19",
        createdAt: "2026-12-20T01:02:03.000Z",
        nextCursor: "abc",
        businessDate: "2026-12-20",
        total: 1000,
      }),
    ).toEqual({
      refId: "2026-12-19",
      createdAt: "<timestamp>",
      nextCursor: "<cursor>",
      businessDate: "2026-12-20",
      total: 1000,
    });
    expect(normalize({ nextCursor: null })).toEqual({ nextCursor: null });
  });

  it("객체 키 순서와 상관없이 같은 번호를 붙여요", () => {
    const a = createNormalizer(seed).normalize({ id: "x1", categoryId: "x2" });
    const b = createNormalizer(seed).normalize({ categoryId: "y2", id: "y1" });
    expect(a).toEqual(b);
  });
});
